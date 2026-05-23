// backend/src/services/gmailService.js
import { google } from "googleapis";
import { supabase } from "../config/supabaseClient.js";
import { parseEmailPayload } from "./parserService.js";

/**
 * Triages an incoming email with Gemini AI and executes conditional database operations.
 *
 * @param {string|number} emailLogId - The ID of the parent email log record.
 * @param {string} bodyText - The raw body text of the email.
 */
/**
 * Triages an incoming email with Gemini AI and executes conditional database operations.
 *
 * @param {string|number} emailLogId - The ID of the parent email log record.
 * @param {string} bodyText - The raw body text of the email.
 * @param {string} gmailThreadId - The native Gmail thread ID.
 */
async function triageEmailWithAI(emailLogId, bodyText, gmailThreadId) {
  try {
    console.log(
      `🤖 [gmailService] Running AI Triage on email log ID: ${emailLogId} (Thread: ${gmailThreadId})`,
    );

    let aiMetadata;
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        // Pass the raw body text straight into our new AI parseEmailPayload service
        aiMetadata = await parseEmailPayload(bodyText);
        break; // Success! Break out of the retry loop.
      } catch (error) {
        // Detect 429 Rate Limit / Resource Exhausted error or 503 Service Unavailable
        const isRateLimit =
          error.status === 429 ||
          error.status === 503 ||
          error.statusCode === 429 ||
          error.statusCode === 503 ||
          (error.message && error.message.includes("429")) ||
          (error.message && error.message.includes("503")) ||
          (error.message && error.message.includes("quota")) ||
          (error.message && error.message.includes("RESOURCE_EXHAUSTED")) ||
          (error.message && error.message.includes("Service Unavailable"));

        if (isRateLimit && attempt < maxAttempts) {
          const is503 =
            error.status === 503 ||
            error.statusCode === 503 ||
            (error.message &&
              (error.message.includes("503") ||
                error.message.includes("Service Unavailable")));
          let waitTime = is503 ? 4000 : 3000; // Default fallback to 4s for 503, 3s for 429

          // Parse wait time out of Gemini API error message if possible
          if (error.message) {
            const retryMatch = error.message.match(/retry in ([\d\.]+)s/);
            if (retryMatch) {
              waitTime = Math.ceil(parseFloat(retryMatch[1]) * 1000);
            } else {
              const secondsMatch = error.message.match(/retryDelay":"(\d+)s/);
              if (secondsMatch) {
                waitTime = parseInt(secondsMatch[1]) * 1000;
              }
            }
          }

          // Fallback to checking error.retryDelay if passed directly by the SDK
          if (error.retryDelay) {
            const delayStr = String(error.retryDelay);
            if (delayStr.endsWith("s")) {
              waitTime = parseInt(delayStr.slice(0, -1)) * 1000;
            } else if (!isNaN(Number(delayStr))) {
              waitTime = Number(delayStr);
            }
          }

          console.warn(
            `⚠️ [AI Rate Limiter] Hit 429. Backing off for ${waitTime}ms before attempt #${attempt + 1}...`,
          );
          await new Promise((resolve) => setTimeout(resolve, waitTime));
        } else {
          // If not 429 or max attempts reached, rethrow the error to outer block
          throw error;
        }
      }
    }

    // Inject Telemetry (as specified by user request)
    console.log(
      `\x1b[35m[AI Triage]\x1b[0m ${aiMetadata.isLogistics ? "PARSED" : "IGNORED"} | Carrier: ${aiMetadata.carrier} | Container: ${aiMetadata.containerNumber}`,
    );

    // Handle Negative Matches (Spam/Newsletters)
    if (!aiMetadata.isLogistics) {
      console.log(
        `🤖 AI Triage: Ignored non-logistics email for log ID ${emailLogId}`,
      );

      const { error: logError } = await supabase
        .from("email_logs")
        .update({
          status: "ignored",
          shipment_id: null,
        })
        .eq("id", emailLogId);

      if (logError) {
        console.error(
          `❌ [gmailService] Failed to update email log to ignored:`,
          logError.message,
        );
      }
      return;
    }

    // Handle Positive Matches (Logistics Updates)
    let containerNumber = aiMetadata.containerNumber;
    let shipmentId = null;

    if (!containerNumber) {
      console.warn(
        `⚠️ [gmailService] AI marked as logistics but no container number was extracted. Checking thread context...`,
      );

      // Smart Thread Lookup Fallback
      const { data: parentLog, error: parentError } = await supabase
        .from("email_logs")
        .select("shipment_id")
        .eq("gmail_thread_id", gmailThreadId)
        .neq("shipment_id", "00000000-0000-0000-0000-000000000000")
        .limit(1)
        .maybeSingle();

      if (parentError) {
        console.warn(`⚠️ [gmailService] Thread ID lookup failed:`, parentError.message);
      }

      if (parentLog && parentLog.shipment_id) {
        console.log(
          `🧵 [gmailService] Smart Threading: Found parent email log. Linking to existing shipment ID: ${parentLog.shipment_id}`,
        );
        shipmentId = parentLog.shipment_id;
      } else {
        console.warn(
          `⚠️ [gmailService] No parent shipment found in thread history. Bypassing fallback.`,
        );
      }
    }

    // If we have a container number, check if a shipment exists for it
    let existingShipment = null;
    if (containerNumber) {
      const { data: checkShip, error: checkError } = await supabase
        .from("shipments")
        .select("*")
        .eq("container_number", containerNumber)
        .maybeSingle();

      if (checkError) {
        console.error(
          `❌ [gmailService] Error checking existing shipment for ${containerNumber}:`,
          checkError.message,
        );
        return;
      }
      existingShipment = checkShip;
      if (existingShipment) {
        shipmentId = existingShipment.id;
      }
    }

    // Validate status values matching schema constraints
    const allowedStatuses = [
      "transit",
      "cleared",
      "missing_docs",
      "no_response",
    ];
    const normalizedStatus = allowedStatuses.includes(aiMetadata.status)
      ? aiMetadata.status
      : "transit";

    // If we resolved the shipment (either by container_number or via gmail_thread_id)
    if (shipmentId) {
      // Query the shipment details if we haven't already
      if (!existingShipment) {
        const { data: shipRec } = await supabase
          .from("shipments")
          .select("*")
          .eq("id", shipmentId)
          .maybeSingle();
        existingShipment = shipRec;
      }

      if (existingShipment) {
        // Check if the shipment has been manually updated by the user
        const isManual = existingShipment.is_manually_updated === true;
        const updateData = {
          origin: aiMetadata.origin || existingShipment.origin || "Unknown Port",
          destination:
            aiMetadata.destination ||
            existingShipment.destination ||
            "Unknown Port",
          last_updated: new Date().toISOString(),
        };

        if (isManual) {
          console.log(
            `🛡️ [gmailService] Container/Shipment ${shipmentId} has been manually updated by a user. Protecting status field from AI override.`,
          );
        } else {
          console.log(
            `💾 [gmailService] Container/Shipment ${shipmentId} exists and is not manually updated. Overwriting status, origin, and destination...`,
          );
          updateData.status = normalizedStatus;
        }

        const { data: updatedShipment, error: updateError } = await supabase
          .from("shipments")
          .update(updateData)
          .eq("id", shipmentId)
          .select();

        if (updateError) {
          console.error(
            `❌ [gmailService] Failed to update shipment ${shipmentId}:`,
            updateError.message,
          );
        } else {
          const finalStatus = isManual
            ? existingShipment.status
            : normalizedStatus;
          console.log(
            `✅ [gmailService] AI Triage: Updated Shipment ${shipmentId} - Status: ${finalStatus} (Protected: ${isManual})`,
          );
        }
      }
    } else if (containerNumber) {
      // Execute an INSERT to spin up a brand new shipment row asset dynamically using AI data
      console.log(
        `💾 [gmailService] Container ${containerNumber} does not exist. Spinning up a new shipment asset...`,
      );
      const newShipmentRecord = {
        user_id: "00000000-0000-0000-0000-000000000000", // Diagnostic fallback UUID
        container_number: containerNumber,
        status: normalizedStatus,
        origin: aiMetadata.origin || "Unknown Port",
        destination: aiMetadata.destination || "Unknown Port",
        bill_of_lading: containerNumber, // Match container number
        is_manually_updated: false,
        last_updated: new Date().toISOString(),
      };

      const { data: insertedShipment, error: insertError } = await supabase
        .from("shipments")
        .insert([newShipmentRecord])
        .select();

      if (insertError) {
        console.error(
          `❌ [gmailService] Failed to insert new shipment ${containerNumber}:`,
          insertError.message,
        );
      } else {
        console.log(
          `✅ [gmailService] AI Triage: Inserted Container ${containerNumber} - Status: ${normalizedStatus}`,
        );
        shipmentId = insertedShipment?.[0]?.id;
      }
    } else {
      // We have no shipment ID and no container number was found, so we mark it parsed but link it to fallback diagnostic shipment
      console.warn(
        `⚠️ [gmailService] No shipmentId resolved and no containerNumber extracted. Defaulting to diagnostic fallback.`,
      );
      shipmentId = "00000000-0000-0000-0000-000000000000";
    }

    // Connect the email log to the actual shipment asset and set status: 'parsed'
    if (shipmentId) {
      console.log(
        `🔗 [gmailService] Linking email log ${emailLogId} to shipment ID ${shipmentId} with status 'parsed'...`,
      );
      const { error: linkError } = await supabase
        .from("email_logs")
        .update({
          status: "parsed",
          shipment_id: shipmentId,
        })
        .eq("id", emailLogId);

      if (linkError) {
        console.error(
          `❌ [gmailService] Failed to link email log ${emailLogId} to shipment ${shipmentId}:`,
          linkError.message,
        );
      }
    }
  } catch (error) {
    console.error(
      `❌ [gmailService] Isolated parsing/DB failure for email log ID ${emailLogId}:`,
      error.message || error,
    );

    // Fallback: update email log status to 'ignored' so it does not get stuck in pending
    try {
      const { error: logError } = await supabase
        .from("email_logs")
        .update({
          status: "ignored",
          shipment_id: null,
        })
        .eq("id", emailLogId);

      if (logError) {
        console.error(
          `❌ [gmailService] Failed to update failed email log status to ignored:`,
          logError.message,
        );
      }
    } catch (dbErr) {
      console.error(
        `❌ [gmailService] Fallback database update failed for email log ID ${emailLogId}:`,
        dbErr.message || dbErr,
      );
    }
  }
}

// Helper to decode base64url data to plain UTF-8 text
function decodeBase64Url(data) {
  if (!data) return "";
  const standardBase64 = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(standardBase64, "base64").toString("utf8");
}

// Helper to recursively find the plain text body from a message payload
function getPlainBody(part) {
  if (!part) return "";

  if (part.mimeType === "text/plain" && part.body && part.body.data) {
    return decodeBase64Url(part.body.data);
  }

  if (part.parts) {
    for (const subPart of part.parts) {
      const body = getPlainBody(subPart);
      if (body) return body;
    }
  }

  if (part.body && part.body.data) {
    return decodeBase64Url(part.body.data);
  }

  return "";
}

// Helper to find a specific header value by name
function getHeader(headers, name) {
  if (!headers) return "";
  const header = headers.find(
    (h) => h.name.toLowerCase() === name.toLowerCase(),
  );
  return header ? header.value : "";
}

/**
 * Syncs Gmail messages matching logistics queries, registers database logs
 * with strict foreign key constraints, and triggers rule-based parsing.
 *
 * @param {string} emailAddress - The email address of the connected inbox.
 */
export async function triggerInitialSync(emailAddress) {
  try {
    console.log(
      `\n🔄 [gmailService] Starting production database-aligned sync for: ${emailAddress}`,
    );

    // 1. Fetch credentials from Supabase
    const { data: inbox, error: dbError } = await supabase
      .from("connected_inboxes")
      .select("*")
      .eq("email_address", emailAddress)
      .maybeSingle();

    if (dbError) {
      console.error(
        `❌ [gmailService] Database query error for ${emailAddress}:`,
        dbError.message,
      );
      throw new Error(`Database query error: ${dbError.message}`);
    }

    if (!inbox) {
      console.error(
        `❌ [gmailService] Connected inbox not found in database for: ${emailAddress}`,
      );
      throw new Error(`Connected inbox not found`);
    }

    const { oauth_access_token, oauth_refresh_token } = inbox;

    if (!oauth_access_token) {
      console.error(
        `❌ [gmailService] Missing OAuth access token for: ${emailAddress}`,
      );
      throw new Error(`Missing OAuth token`);
    }

    // 2. Initialize OAuth2 Client
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI,
    );

    oauth2Client.setCredentials({
      access_token: oauth_access_token,
      refresh_token: oauth_refresh_token,
    });

    const gmail = google.gmail({ version: "v1", auth: oauth2Client });

    // 3. Query the High-Water Mark from public.email_logs
    const { data: latestLog, error: latestLogError } = await supabase
      .from("email_logs")
      .select("received_at")
      .eq("recipient", emailAddress)
      .order("received_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestLogError) {
      console.warn(
        `⚠️ [gmailService] Failed to query latest log timestamp:`,
        latestLogError.message,
      );
    }

    let queryStr =
      'FedEx OR UPS OR DHL OR "tracking number" OR "Bill of Lading"';
    if (latestLog && latestLog.received_at) {
      // Convert standard ISO date to Unix timestamp in seconds
      const unixTimestamp = Math.floor(
        new Date(latestLog.received_at).getTime() / 1000,
      );
      queryStr += ` after:${unixTimestamp}`;
      console.log(
        `🕒 [gmailService] Delta Sync: Found previous sync timestamp. Appending 'after:${unixTimestamp}' to query.`,
      );
    }

    // 4. Query messages using logistics search filters (limited to 5 for fast verification)
    console.log(`📧 [gmailService] Querying Gmail with filter query...`);
    const listResponse = await gmail.users.messages.list({
      userId: "me",
      q: queryStr,
      maxResults: 5,
    });

    const messages = listResponse.data.messages || [];
    console.log(
      `✅ [gmailService] Found ${messages.length} logistics matching messages.`,
    );

    // Short-Circuit Empty Syncloops
    if (messages.length === 0) {
      console.log(
        `ℹ️ [gmailService] Zero matching messages found. Exiting sync pipeline.`,
      );
      return {
        status: "success",
        messagesProcessed: 0,
        message: "Inbox is already fully up to date.",
      };
    }

    // 5. Ensure the parent diagnostic fallback shipment exists (Foreign Key requirement)
    const fallbackShipmentId = "00000000-0000-0000-0000-000000000000";
    console.log(
      `💾 [gmailService] Ensuring fallback diagnostic shipment exists...`,
    );
    const { error: shipmentUpsertError } = await supabase
      .from("shipments")
      .upsert(
        [
          {
            id: fallbackShipmentId,
            user_id: "00000000-0000-0000-0000-000000000000",
            container_number: "MOCK-CON-0001",
            origin: "Diagnostic Port",
            destination: "Local Development Lab",
            status: "transit",
          },
        ],
        { onConflict: "id" },
      );

    if (shipmentUpsertError) {
      console.error(
        `❌ [gmailService] Failed to upsert diagnostic fallback shipment:`,
        shipmentUpsertError.message,
      );
      throw new Error(`Failed to upsert diagnostic fallback shipment`);
    }

    // 6. Loop through messages, fetch details, and upsert records
    for (const message of messages) {
      try {
        console.log(
          `🔍 [gmailService] Retrieving full content for message: ${message.id}`,
        );
        const detailResponse = await gmail.users.messages.get({
          userId: "me",
          id: message.id,
          format: "full",
        });

        const msgData = detailResponse.data;
        const snippet = msgData.snippet || "";
        const headers = msgData.payload?.headers || [];

        const subject = getHeader(headers, "Subject") || "(No Subject)";
        const sender = getHeader(headers, "From") || "Unknown Sender";
        const recipient = getHeader(headers, "To") || emailAddress;

        // =================================================================
        // 🛡️ MANUAL PRE-SAVE SAFETY GUARDRAIL (Kills Newsletter/Promo Spam)
        // =================================================================
        const lowSubject = subject.toLowerCase();
        const lowSender = sender.toLowerCase();

        if (/theresanaiforthat|taaft|newsletter|digest|no-reply|noreply/.test(lowSender + ' ' + lowSubject)) {
          console.log(
            `\x1b[31m🚫 [Guardrail Check] Blocked spam/newsletter/no-reply message: "${subject}" from [${sender}]\x1b[0m`,
          );
          continue; // Instantly breaks this loop iteration and moves to the next email
        }
        // =================================================================

        // Extract plain text body
        let bodyText = getPlainBody(msgData.payload);
        if (!bodyText) {
          bodyText = snippet; // Fallback to snippet if plain text parser resolved empty
        }

        // 7. Write to public.email_logs using UPSERT bound to google_message_id
        const logPayload = {
          shipment_id: fallbackShipmentId,
          google_message_id: message.id,
          gmail_thread_id: msgData.threadId || message.threadId || null, // Capture native Gmail thread ID with forced fallback
          sender: sender,
          recipient: recipient,
          subject: subject,
          body_text: bodyText,
          received_at: new Date().toISOString(),
        };

        console.log(`💾 [gmailService] Verification Trace - Thread ID being sent to Supabase: "${logPayload.gmail_thread_id}"`);

        console.log(
          `💾 [gmailService] Upserting email log in database for message: ${message.id}`,
        );
        const { data: upsertedRows, error: upsertError } = await supabase
          .from("email_logs")
          .upsert(logPayload, { onConflict: "google_message_id" })
          .select();

        if (upsertError) {
          console.error(
            `❌ [gmailService] Failed to upsert log for ${message.id}:`,
            upsertError.message,
          );
          continue;
        }

        const logRow =
          upsertedRows && upsertedRows.length > 0 ? upsertedRows[0] : null;
        if (logRow) {
          console.log(`✅ [gmailService] Saved email log ID: ${logRow.id}`);

          // Await triage execution sequentially to guarantee the frontend sync finishes completely
          try {
            await triageEmailWithAI(logRow.id, bodyText, msgData.threadId);
          } catch (triageErr) {
            console.error(
              `❌ [gmailService] AI Triage pipeline failure on log ID ${logRow.id}:`,
              triageErr.message || triageErr,
            );
          }
        }
      } catch (msgError) {
        console.error(
          `❌ [gmailService] Error details fetch failed for ${message.id}:`,
          msgError.message,
        );
      }
    }

    console.log(
      `✅ [gmailService] Inbox sync cycle completed for: ${emailAddress}`,
    );
    return {
      status: "success",
      messagesProcessed: messages.length,
      message: "Inbox synchronization cycle finished successfully.",
    };
  } catch (error) {
    console.error(
      `❌ [gmailService] Critical error inside triggerInitialSync execution loop:`,
      error,
    );
    throw error;
  }
}

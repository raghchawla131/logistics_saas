// backend/src/services/parserService.js
import { supabase } from '../config/supabaseClient.js';
import { ai } from '../config/geminiClient.js';

/**
 * Updates the processed status of a record in the public.email_logs table.
 * 
 * @param {string|number} emailLogId - The ID of the email log record.
 * @param {'parsed'|'ignored'} status - The target status to update to.
 */
async function updateEmailLogStatus(emailLogId, status) {
  console.log(`💾 [parserService] Updating email log ID ${emailLogId} status to: '${status}'`);
  const { error } = await supabase
    .from('email_logs')
    .update({ status: status })
    .eq('id', emailLogId);

  if (error) {
    console.error(`❌ [parserService] Failed to update email log status:`, error.message);
  }
}

/**
 * Parses email body content for logistics indicators (carrier names, tracking IDs, status keywords),
 * upserts extracted metadata into public.shipments, and updates the email_logs table.
 * 
 * @param {string|number} emailLogId - The ID of the database email log entry.
 * @param {string} bodyText - The raw or text body of the email.
 * @returns {Promise<object|null>} The parsed shipment record, or null if ignored.
 */
export async function parseEmailForShipments(emailLogId, bodyText) {
  try {
    console.log(`\n🔍 [parserService] Running parsing engine on email log ID: ${emailLogId}`);

    if (!bodyText) {
      console.warn(`⚠️ [parserService] Empty email body received for log ID ${emailLogId}. Ignoring.`);
      await updateEmailLogStatus(emailLogId, 'ignored');
      return null;
    }

    // 1. Regular Expression Scanning for Tracking IDs
    // - UPS tracking numbers usually start with "1Z" followed by 16 alphanumeric characters
    // - FedEx/DHL tracking numbers often appear as 12-digit numeric codes
    const upsMatch = bodyText.match(/\b(1Z[A-Z0-9]{16})\b/i);
    const fedexDhlMatch = bodyText.match(/\b(\d{12})\b/);
    
    // 2. Scan for Carrier Keywords
    const carrierMatch = bodyText.match(/\b(FedEx|UPS|DHL|Maersk|Flexport)\b/i);

    let trackingNumber = null;
    let carrierName = 'Unknown';

    if (upsMatch) {
      trackingNumber = upsMatch[1].toUpperCase();
      carrierName = 'UPS';
    } else if (fedexDhlMatch) {
      trackingNumber = fedexDhlMatch[1];
      carrierName = carrierMatch ? carrierMatch[1] : 'FedEx'; // Default 12-digits to FedEx unless specified
    }

    // 3. Scan for Status Tracking Keywords
    const statusMatch = bodyText.match(/\b(shipped|in transit|delivered|delayed|dispatched|arrived|held|exception)\b/i);

    // Evaluate if there is enough logistics context to catalog this email
    const hasLogisticsData = trackingNumber || (carrierMatch && statusMatch);

    if (!hasLogisticsData) {
      console.log(`ℹ️ [parserService] No logistics indicators matched. Marking log as ignored.`);
      await updateEmailLogStatus(emailLogId, 'ignored');
      return null;
    }

    // Determine clean carrier label
    if (carrierName === 'Unknown' && carrierMatch) {
      carrierName = carrierMatch[1];
    }

    // Generate a mock tracking number if a carrier/status match occurred without a numeric tracking ID
    if (!trackingNumber) {
      trackingNumber = `MOCK-TRK-${Math.floor(100000 + Math.random() * 900000)}`;
      console.log(`ℹ️ [parserService] Keywords matched without ID. Generating mock ID: ${trackingNumber}`);
    }

    // 4. Map current status based on keywords
    let currentStatus = 'In Transit';
    const bodyLower = bodyText.toLowerCase();

    if (bodyLower.match(/\b(delayed|held|exception|stuck)\b/)) {
      currentStatus = 'Delayed';
    } else if (bodyLower.match(/\b(delivered|completed|received|arrived)\b/)) {
      currentStatus = 'Delivered';
    } else if (bodyLower.match(/\b(shipped|dispatched|transit|moving)\b/)) {
      currentStatus = 'In Transit';
    }

    // 5. Mock Estimated Delivery (e.g., 3 days from processing)
    const estimatedDeliveryDate = new Date();
    estimatedDeliveryDate.setDate(estimatedDeliveryDate.getDate() + 3);

    // Compile the shipment object
    const shipmentRecord = {
      user_id: '00000000-0000-0000-0000-000000000000', // Fallback diagnostic user ID
      container_number: `CON-${trackingNumber.slice(-8).toUpperCase()}`, // Derived container number
      tracking_number: trackingNumber,
      carrier: carrierName.charAt(0).toUpperCase() + carrierName.slice(1).toLowerCase(), // Proper name casing
      origin: 'Diagnostic Port',
      destination: 'Local Development Lab',
      status: currentStatus.toLowerCase() === 'in transit' ? 'transit' : currentStatus.toLowerCase(),
      estimated_delivery: estimatedDeliveryDate.toISOString()
    };

    console.log(`📥 [parserService] Match found! Storing shipment in Supabase:`, shipmentRecord);

    const { data: insertedShipments, error: insertError } = await supabase
      .from('shipments')
      .insert([shipmentRecord])
      .select();

    if (insertError) {
      console.error(`❌ [parserService] Failed to record shipment in Supabase:`, insertError.message);
      throw insertError;
    }

    console.log(`✅ [parserService] Shipment successfully saved under ID: ${insertedShipments[0]?.id || trackingNumber}`);

    // Update email log status to 'parsed'
    await updateEmailLogStatus(emailLogId, 'parsed');

    return shipmentRecord;

  } catch (error) {
    console.error(`❌ [parserService] Error occurred during parsing chain:`, error);
    // Attempt fallback status write to prevent logging pipeline deadlocks
    try {
      await updateEmailLogStatus(emailLogId, 'ignored');
    } catch (_) {}
    throw error;
  }
}

/**
 * Analyzes the email body text utilizing Gemini 2.5 Flash to extract structured logistics metadata.
 * 
 * @param {string} bodyText - The raw or text body of the email.
 * @returns {Promise<object>} The extracted schema payload or fallback object.
 */
export async function parseEmailPayload(bodyText) {
  try {
    console.log(`🤖 [parserService] Initiating Gemini analysis on email payload...`);

    if (!bodyText || !bodyText.trim()) {
      console.warn(`⚠️ [parserService] Empty body text provided to Gemini parser.`);
      return {
        isLogistics: false,
        containerNumber: null,
        carrier: null,
        status: null,
        origin: null,
        destination: null,
        summary: "Empty email payload received."
      };
    }

    const prompt = `Analyze the following email body text and extract logistics tracking information.
    Determine if this is a logistics email (contains cargo tracking, shipping milestones, bills of lading, or logistics port updates).
    If it is NOT a logistics email (e.g., it is marketing, spam, casual conversations, or general tech newsletters), set "isLogistics" to false and all other values to null.

    Output a strict JSON object matching this schema exactly:
    {
      "isLogistics": boolean,
      "containerNumber": string | null,
      "carrier": string | null,
      "status": "transit" | "cleared" | "missing_docs" | "no_response" | null,
      "origin": string | null,
      "destination": string | null,
      "summary": string
    }

    Rules:
    - containerNumber: Extract container or tracking number if found (e.g. UPS track, container IDs, BOL number).
    - carrier: E.g., FedEx, UPS, DHL, Maersk, Flexport, etc.
    - status: MUST map strictly to one of "transit", "cleared", "missing_docs", "no_response", or null.
    - origin: Origin port or city.
    - destination: Destination port or city.
    - summary: A single-sentence tactical logistics summary of the email content.

    Email Content:
    """
    ${bodyText}
    """`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const responseText = response.text;
    console.log(`🤖 [parserService] Gemini raw response:`, responseText);

    const parsedData = JSON.parse(responseText);
    
    // Perform robust defensive typing/formatting validation
    return {
      isLogistics: Boolean(parsedData.isLogistics),
      containerNumber: parsedData.containerNumber || null,
      carrier: parsedData.carrier || null,
      status: ['transit', 'cleared', 'missing_docs', 'no_response'].includes(parsedData.status) ? parsedData.status : null,
      origin: parsedData.origin || null,
      destination: parsedData.destination || null,
      summary: parsedData.summary || "No summary provided by Gemini."
    };

  } catch (error) {
    // Detect 429 Rate Limit / Resource Exhausted error or 503 Service Unavailable to propagate for retries
    const isRateLimit = error.status === 429 || error.status === 503 ||
                        error.statusCode === 429 || error.statusCode === 503 ||
                        (error.message && error.message.includes('429')) || 
                        (error.message && error.message.includes('503')) ||
                        (error.message && error.message.includes('quota')) ||
                        (error.message && error.message.includes('RESOURCE_EXHAUSTED')) ||
                        (error.message && error.message.includes('Service Unavailable'));

    if (isRateLimit) {
      console.warn(`⚠️ [parserService] Gemini rate limit or 503 detected. Rethrowing for parent retry handler...`);
      throw error;
    }

    console.error(`❌ [parserService] Gemini parsing chain failure:`, error);
    return {
      isLogistics: false,
      containerNumber: null,
      carrier: null,
      status: null,
      origin: null,
      destination: null,
      summary: `Failed to analyze email content: ${error.message || error}`
    };
  }
}

// backend/src/controllers/shipmentController.js
import { supabase } from '../config/supabaseClient.js';

/**
 * Exposes a secure patch endpoint to update shipment status.
 * Expects a valid status string and updates the matching row in public.shipments.
 * 
 * Route: PATCH /api/shipments/:id/status
 */
export const updateShipmentStatus = async (req, res) => {
  const shipmentId = req.params.id;
  const { status } = req.body;

  console.log(`📡 [shipmentController] Incoming PATCH request for shipment ID: ${shipmentId}, Target Status: '${status}'`);

  // 1. Validate status against allowed Postgres schema constraint values
  const allowedStatuses = ['no_response', 'missing_docs', 'transit', 'cleared'];

  if (!status) {
    console.warn(`⚠️ [shipmentController] Status parameter is missing in request body.`);
    return res.status(400).json({ error: 'Status is required in the request body' });
  }

  const normalizedStatus = status.toLowerCase().trim();

  if (!allowedStatuses.includes(normalizedStatus)) {
    console.warn(`⚠️ [shipmentController] Invalid status value received: '${status}'.`);
    return res.status(400).json({ 
      error: `Invalid status value. Must be one of: ${allowedStatuses.join(', ')}` 
    });
  }

  try {
    console.log(`💾 [shipmentController] Updating shipment ${shipmentId} in database: status='${normalizedStatus}', is_manually_updated=true`);
    
    // 2. Perform the update query using our server Supabase client
    const { data, error } = await supabase
      .from('shipments')
      .update({ 
        status: normalizedStatus,
        ...req.body,
        is_manually_updated: true, // <-- FORCE THIS VALUE TO TRUE HERE
        last_updated: new Date().toISOString() 
      })
      .eq('id', shipmentId)
      .select();

    if (error) {
      console.error(`❌ [shipmentController] Supabase update returned an error:`, error.message);
      return res.status(500).json({ 
        error: 'Database update failed', 
        details: error.message 
      });
    }

    if (!data || data.length === 0) {
      console.warn(`⚠️ [shipmentController] No shipment row matched ID: ${shipmentId}`);
      return res.status(404).json({ error: `Shipment with ID ${shipmentId} not found` });
    }

    console.log(`✅ [shipmentController] Shipment updated successfully:`, data[0]);

    // 3. Return the updated row object back with a 200 response
    return res.status(200).json(data[0]);

  } catch (error) {
    console.error(`❌ [shipmentController] Unhandled crash during status update:`, error);
    return res.status(500).json({ 
      error: 'An internal server error occurred while updating shipment status',
      details: error.message || error 
    });
  }
};

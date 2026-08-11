/**
 * @swagger
 * tags:
 *   name: Pulse
 *   description: Pulse sensor monitoring
 */

/**
 * @swagger
 * /pulse:
 *   get:
 *     summary: Get pulse records the caller is authorized to read
 *     tags: [Pulse]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *           maximum: 200
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           default: 0
 *     responses:
 *       401:
 *         description: Missing token
 *       403:
 *         description: Invalid token
 *       200:
 *         description: Pulse readings for the caller's device (all devices for admins)
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Pulse'
 *   post:
 *     summary: Add a new pulse record for an authorized device
 *     tags: [Pulse]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [device_id, pulse]
 *             properties:
 *               device_id:
 *                 type: string
 *               pulse:
 *                 type: integer
 *     responses:
 *       401:
 *         description: Missing token
 *       403:
 *         description: Not authorized for this device
 *       201:
 *         description: Created pulse record
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Pulse'
 */

/**
 * @swagger
 * /pulse/{id}/latest-data:
 *   get:
 *     summary: Get latest pulse data for a device
 *     tags: [Pulse]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Device ID
 *     responses:
 *       200:
 *         description: Latest pulse data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 device_id:
 *                   type: string
 *                 latest_pulse:
 *                   type: integer
 *                 latest_timestamp:
 *                   type: string
 *                   format: date-time
 *       401:
 *         description: Missing token
 *       403:
 *         description: Not authorized for this device
 *       404:
 *         description: No data found
 */

/**
 * @swagger
 * /pulse/{id}/trend:
 *   get:
 *     summary: Get last 50 pulse readings for a device
 *     tags: [Pulse]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Device ID
 *     responses:
 *       200:
 *         description: Pulse trend data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 device_id:
 *                   type: string
 *                 trend:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Pulse'
 *       401:
 *         description: Missing token
 *       403:
 *         description: Not authorized for this device
 *       404:
 *         description: No trend data found
 */

/**
 * @swagger
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *   schemas:
 *     Pulse:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *         device_id:
 *           type: string
 *         pulse:
 *           type: integer
 *         created_at:
 *           type: string
 *           format: date-time
 */

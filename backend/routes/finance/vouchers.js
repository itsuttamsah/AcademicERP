const express = require("express");
const router = express.Router();
const db = require("../../mysqlClient");
const { requireRole } = require("../../middleware/authorize");

// List all vouchers
router.get(
  "/",
  requireRole("admin", "superadmin", "accountant", "coordinator"),
  async (req, res) => {
    try {
      const [rows] = await db.query("SELECT * FROM vouchers ORDER BY id ASC");
      res.json(rows);
    } catch (err) {
      console.error("Error fetching vouchers:", err);
      res.status(500).json({ error: "Failed to fetch vouchers" });
    }
  },
);

// Create a new voucher
router.post(
  "/",
  requireRole("admin", "superadmin", "accountant"),
  async (req, res) => {
    const { name, code, voucher_type, numbering, prefix, status } = req.body;
    try {
      const [result] = await db.query(
        "INSERT INTO vouchers (name, code, voucher_type, numbering, prefix, status) VALUES (?, ?, ?, ?, ?, ?)",
        [
          name,
          code,
          voucher_type,
          numbering || "Automatic",
          prefix,
          status || "Active",
        ],
      );
      const [newRow] = await db.query("SELECT * FROM vouchers WHERE id = ?", [
        result.insertId,
      ]);
      res.status(201).json(newRow[0]);
    } catch (err) {
      console.error("Error creating voucher:", err);
      res.status(500).json({ error: "Failed to create voucher" });
    }
  },
);

// Get a specific voucher
router.get(
  "/:id",
  requireRole("admin", "superadmin", "accountant", "coordinator"),
  async (req, res) => {
    const { id } = req.params;
    try {
      const [rows] = await db.query("SELECT * FROM vouchers WHERE id = ?", [
        id,
      ]);
      if (rows.length === 0)
        return res.status(404).json({ error: "Voucher not found" });
      res.json(rows[0]);
    } catch (err) {
      console.error("Error fetching voucher:", err);
      res.status(500).json({ error: "Failed to fetch voucher" });
    }
  },
);

// Update a voucher
router.put(
  "/:id",
  requireRole("admin", "superadmin", "accountant"),
  async (req, res) => {
    const { id } = req.params;
    const { name, code, voucher_type, numbering, prefix, status } = req.body;
    try {
      await db.query(
        "UPDATE vouchers SET name = ?, code = ?, voucher_type = ?, numbering = ?, prefix = ?, status = ? WHERE id = ?",
        [name, code, voucher_type, numbering, prefix, status, id],
      );
      const [rows] = await db.query("SELECT * FROM vouchers WHERE id = ?", [
        id,
      ]);
      res.json(rows[0]);
    } catch (err) {
      console.error("Error updating voucher:", err);
      res.status(500).json({ error: "Failed to update voucher" });
    }
  },
);

// Delete a voucher
router.delete(
  "/:id",
  requireRole("admin", "superadmin", "accountant"),
  async (req, res) => {
    const { id } = req.params;
    try {
      await db.query("DELETE FROM vouchers WHERE id = ?", [id]);
      res.json({ message: "Voucher deleted" });
    } catch (err) {
      console.error("Error deleting voucher:", err);
      res.status(500).json({ error: "Failed to delete voucher" });
    }
  },
);

module.exports = router;

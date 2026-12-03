// backend/routes/websitemanagement/publicWebsite.js
// Public Read-Only Endpoints for Website Frontend & Mobile App Consumption
const express = require("express");
const router = express.Router();
const db = require("../../mysqlClient");
const nodemailer = require("nodemailer");
const _nepaliDatePkg = require("nepali-date-converter");
const NepaliDate = _nepaliDatePkg.default || _nepaliDatePkg;
const { decrypt } = require("../../utils/commCrypto");

const getTodayBsDate = () => {
  try {
    const nd = new NepaliDate();
    return `${nd.getYear()}-${String(nd.getMonth() + 1).padStart(2, "0")}-${String(nd.getDate()).padStart(2, "0")}`;
  } catch (err) {
    console.error("[PublicWebsite] getTodayBsDate error:", err);
    return "";
  }
};

const normalizeBsDate = (value) => {
  if (!value) return "";

  let raw = "";
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    raw = `${y}-${m}-${d}`;
  } else {
    raw = String(value).trim();
  }
  if (!raw) return "";

  const dateOnly = raw.split("T")[0];
  const [yearStr, monthStr, dayStr] = dateOnly.split("-");
  if (!yearStr || !monthStr || !dayStr) return "";

  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day)
  )
    return "";

  // Existing banners may already be stored as AD dates when the picker was configured as AD.
  // Convert AD-year values into BS before comparing against the current BS date.
  if (year < 2050) {
    try {
      const adDate = new Date(year, month - 1, day);
      const nd = NepaliDate.fromAD(adDate);
      return `${nd.getYear()}-${String(nd.getMonth() + 1).padStart(2, "0")}-${String(nd.getDate()).padStart(2, "0")}`;
    } catch (err) {
      return dateOnly;
    }
  }

  return dateOnly;
};

const isActiveBanner = (banner) => {
  if (!banner || Number(banner.is_active) !== 1) return false;

  const today = getTodayBsDate();
  if (!today) return true; // If BS date fails, fall back to active flag check

  const start = normalizeBsDate(banner.start_date);
  const end = normalizeBsDate(banner.end_date);

  if (start && start > today) return false;
  if (end && end < today) return false;

  return true;
};

// 0. School Info / Branding (name, address, logo) — backs the mobile app's
// pre-login screen and login screen. Reads the same `school_info` row the
// admin panel's System Setup > School Info page manages (see
// backend/routes/system/config.js), but only exposes the subset that's
// safe to show publicly (no PAN/VAT, registration no, etc.) since this
// endpoint has no auth in front of it.
router.get("/school-info", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM school_info LIMIT 1");
    const info = rows[0] || {};
    res.json({
      name: info.name || "",
      displayName: info.displayName || info.name || "",
      address: info.address || "",
      phone: info.phone || "",
      email: info.email || "",
      website: info.website || "",
      slogan: info.slogan || "",
      logo: info.logo || "",
    });
  } catch (err) {
    console.error("[PublicWebsite] GET /school-info error:", err);
    res.status(500).json({ error: "Failed to fetch school info" });
  }
});

// 1. Settings / Branding
router.get("/settings", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT setting_key, setting_value FROM website_settings",
    );
    const settings = {};
    rows.forEach((r) => {
      settings[r.setting_key] = r.setting_value;
    });
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch public settings" });
  }
});

// 2. Multi-Channel Notices (channel = 'web' | 'app' | 'all')
router.get("/notices", async (req, res) => {
  try {
    const channel = req.query.channel || "web";
    let sql = "SELECT * FROM website_notices WHERE is_active = 1";
    let params = [];

    if (channel === "web") {
      sql += " AND show_on_website = 1";
    } else if (channel === "app") {
      sql += " AND show_on_app = 1";
    }

    sql += " ORDER BY order_no ASC, id DESC";
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch notices" });
  }
});

// 2b. Popup Banners for Web/App
router.get("/notices/popup", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM website_notices WHERE is_active = 1 AND show_as_popup_banner = 1 ORDER BY order_no ASC, id DESC LIMIT 5",
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch popup banners" });
  }
});

// 2c. Public Announcements (for mobile app Home screen & public web)
router.get("/announcements", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const [rows] = await db.query(
      `SELECT id, title, category, target_audience, publish_date, expiry_date, author_name, content, attachment_url, is_pinned, created_at
       FROM comm_announcements
       WHERE is_active = 1
       ORDER BY is_pinned DESC, id DESC
       LIMIT ?`,
      [limit]
    );
    res.json(rows);
  } catch (err) {
    console.error("[PublicWebsite] GET /announcements error:", err);
    res.status(500).json({ error: "Failed to fetch announcements" });
  }
});

// 3. Multi-Channel News & Posts (channel = 'web' | 'app')
router.get("/news", async (req, res) => {
  try {
    const channel = req.query.channel || "web";
    let sql = "SELECT * FROM website_news WHERE is_active = 1";
    if (channel === "web") sql += " AND show_on_website = 1";
    if (channel === "app") sql += " AND show_on_app = 1";
    sql += " ORDER BY order_no ASC, id DESC";

    const [rows] = await db.query(sql);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch news" });
  }
});

// 4. Multi-Channel Wishes & Daily Quotes (channel = 'web' | 'app')
router.get("/wishes", async (req, res) => {
  try {
    const channel = req.query.channel || "web";
    let sql = "SELECT * FROM website_quotes_wishes WHERE is_active = 1";
    if (channel === "web") sql += " AND show_on_website = 1";
    if (channel === "app") sql += " AND show_on_app = 1";
    sql += " ORDER BY order_no ASC, id DESC";

    const [rows] = await db.query(sql);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch wishes & quotes" });
  }
});

// 5. Sliders & Banners
router.get("/sliders", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM website_sliders WHERE is_active = 1 ORDER BY sort_order ASC, id DESC",
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch sliders" });
  }
});

router.get("/banners", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM website_banners WHERE is_active = 1 ORDER BY sort_order ASC, id DESC",
    );
    const visible = rows.filter(isActiveBanner);
    res.json(visible);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch banners" });
  }
});

// 6. Media Albums & Gallery
router.get("/albums", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM website_albums WHERE is_active = 1 ORDER BY sort_order ASC, id DESC",
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch albums" });
  }
});

router.get("/gallery/:albumId", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM website_gallery WHERE album_id = ? AND is_active = 1 ORDER BY sort_order ASC, id DESC",
      [req.params.albumId],
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch gallery" });
  }
});

router.get("/videos", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM website_videos WHERE is_active = 1 ORDER BY sort_order ASC, id DESC",
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch videos" });
  }
});

// 6b. Academic Programs (mirrors website_academic_programs used by the
// admin's WebsiteManagement/Academic/AcademicProgramSetup.jsx — no public
// endpoint existed for this yet)
router.get("/academic-programs", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM website_academic_programs ORDER BY order_no ASC, id DESC",
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch academic programs" });
  }
});

// 7. Core Info
router.get("/core-info", async (req, res) => {
  try {
    const [visions] = await db.query(
      "SELECT * FROM website_visions ORDER BY order_no ASC",
    );
    const [messages] = await db.query(
      "SELECT * FROM website_messages ORDER BY order_no ASC",
    );
    const [team] = await db.query(
      "SELECT * FROM website_team_members ORDER BY order_no ASC",
    );
    const [committee] = await db.query(
      "SELECT * FROM website_committee_members ORDER BY order_no ASC",
    );
    const [grievance] = await db.query(
      "SELECT * FROM website_grievance_members ORDER BY order_no ASC",
    );
    res.json({ visions, messages, team, committee, grievance });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch core info" });
  }
});

// 8. Achievements & Alumni
router.get("/achievements", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM website_achievements WHERE is_active = 1 ORDER BY sort_order ASC, id DESC",
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch achievements" });
  }
});

router.get("/alumni", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM website_alumni WHERE is_active = 1 ORDER BY sort_order ASC, id DESC",
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch alumni" });
  }
});

// 9. Downloads
router.get("/downloads", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM website_downloads WHERE is_active = 1 ORDER BY sort_order ASC, id DESC",
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch downloads" });
  }
});

// 10. Public Contact / Inquiry Submission
router.post("/contact", async (req, res) => {
  try {
    const { name, email, phone, subject, message, source } = req.body;
    if (!name || !email || !message) {
      return res
        .status(400)
        .json({ error: "Name, email, and message are required" });
    }
    const [result] = await db.query(
      "INSERT INTO website_feedback (name, email, phone, subject, message, source) VALUES (?, ?, ?, ?, ?, ?)",
      [name, email, phone || "", subject || "", message, source || "Website"],
    );

    // Send Shared Auto-Reply Email in background
    (async () => {
      try {
        const [commRows] = await db.query(
          "SELECT * FROM comm_settings WHERE id = 1",
        );
        const commSettings = commRows[0];

        if (
          commSettings &&
          commSettings.email_enabled &&
          commSettings.smtp_host
        ) {
          const [settingRows] = await db.query(
            "SELECT setting_key, setting_value FROM website_settings",
          );
          const settings = {};
          settingRows.forEach((r) => {
            settings[r.setting_key] = r.setting_value;
          });

          const autoReplySubject =
            settings.auto_reply_subject || "Thank you for contacting us";
          const autoReplyHeading =
            settings.auto_reply_heading || "Namaste, [Name]!";
          const autoReplyBody =
            settings.auto_reply_body ||
            "Thank you for reaching out to us. We have received your message and will get back to you as soon as possible.";
          const schoolName = settings.site_title || "Our Institution";

          const emailSubject = autoReplySubject
            .replace(/\[Name\]/g, name)
            .replace(/\[SchoolName\]/g, schoolName);
          const emailHeading = autoReplyHeading
            .replace(/\[Name\]/g, name)
            .replace(/\[SchoolName\]/g, schoolName);
          const emailBody = autoReplyBody
            .replace(/\[Name\]/g, name)
            .replace(/\[SchoolName\]/g, schoolName);

          const htmlContent = `
            <div style="font-family: sans-serif; padding: 20px; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px;">
              <h2 style="color: #2563eb; margin-top: 0;">${emailHeading}</h2>
              <div style="font-size: 14px; line-height: 1.6; color: #475569;">
                ${emailBody}
              </div>
              <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
              <p style="font-size: 11px; color: #94a3b8; margin: 0;">
                This is an automated reply from <strong>${schoolName}</strong>. Please do not reply directly to this email.
              </p>
            </div>
          `;

          const decryptedPassword = decrypt(commSettings.smtp_password_enc);
          const transporter = nodemailer.createTransport({
            host: commSettings.smtp_host,
            port: commSettings.smtp_port || 587,
            secure: !!commSettings.smtp_secure,
            auth: commSettings.smtp_username
              ? { user: commSettings.smtp_username, pass: decryptedPassword }
              : undefined,
          });

          await transporter.sendMail({
            from: commSettings.from_email || commSettings.smtp_username,
            to: email,
            subject: emailSubject,
            html: htmlContent,
          });
          console.log(
            `[Public Contact] Auto-reply email sent successfully to ${email}`,
          );
        }
      } catch (err) {
        console.error(
          "[Public Contact] Failed to send auto-reply email:",
          err.message,
        );
      }
    })();

    res.json({
      message: "Thank you for contacting us! We will get back to you soon.",
      id: result.insertId,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to send message" });
  }
});

module.exports = router;

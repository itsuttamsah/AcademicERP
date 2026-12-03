import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Briefcase,
  Calendar,
  Phone,
  Mail,
  MapPin,
  Camera,
  FileText,
  Award,
  Shield,
  Heart,
  AlertTriangle,
  CheckCircle,
  Upload,
  GraduationCap,
  Landmark,
  BadgeCheck,
  Sparkles,
} from "lucide-react";
import { Spinner } from "@/components/ui/Spinner";
import API_URL from "../../../config/api";
import { useTeacher } from "../../../teacher/context/TeacherContext";

/* ── Types & constants ─────────────────────────────────────────────── */
interface ProfileData {
  [key: string]: any;
}

const PERSONAL_FIELDS: [string, string][] = [
  ["Gender", "gender"],
  ["Date of Birth (AD)", "dob_ad"],
  ["Date of Birth (BS)", "dob_bs"],
  ["Marital Status", "marital_status"],
  ["Blood Group", "blood_group"],
  ["Nationality", "nationality"],
  ["Religion", "religion"],
];
const EMERGENCY_FIELDS: [string, string][] = [
  ["Name", "emerg_name"],
  ["Relation", "emerg_rel"],
  ["Phone", "emerg_phone"],
  ["Address", "emerg_addr"],
];
const CONTACT_FIELDS: [string, string][] = [
  ["Mobile No", "contact_no"],
  ["Alt Contact", "alt_contact"],
  ["Personal Email", "personal_email"],
  ["Office Email", "office_email"],
  ["Permanent Address", "perm_address"],
  ["Temporary Address", "temp_address"],
];
const OFFICIAL_FIELDS: [string, string][] = [
  ["Employee Code", "employee_code"],
  ["Designation", "designation"],
  ["Department", "department"],
  ["Date of Joining", "join_date"],
  ["Status", "status"],
];
const EDU_FIELDS: [string, string][] = [
  ["Highest Qualification", "qualification"],
  ["Level", "level"],
  ["Category", "category"],
  ["Teaching Staff", "is_teaching"],
];
const BANK_FIELDS: [string, string][] = [
  ["PAN Number", "pan_id"],
  ["Citizenship No", "citizenship_no"],
  ["Bank Name", "bank_name"],
  ["Branch", "bank_branch"],
  ["Account Name", "bank_acc_name"],
  ["Account Number", "bank_acc_no"],
];
const FULL_FIELDS = new Set([
  "perm_address",
  "temp_address",
  "emerg_addr",
  "personal_email",
  "office_email",
  "bank_acc_name",
  "bank_name",
]);
const CORE_FIELDS = [
  "photo",
  "gender",
  "dob_ad",
  "contact_no",
  "personal_email",
  "perm_address",
  "qualification",
  "pan_id",
  "bank_acc_no",
  "emerg_name",
  "signature",
  "citizenship_no",
];
const EDIT_LABELS: Record<string, string> = {
  personal: "Personal details",
  contact: "Contact information",
  emergency: "Emergency contact",
  education: "Education",
  banking: "Bank & ID",
};
const TABS = [
  { id: "overview", label: "Overview" },
  { id: "personal", label: "Personal" },
  { id: "contact", label: "Contact" },
  { id: "work", label: "Work" },
  { id: "bank", label: "Bank & ID" },
  { id: "docs", label: "Docs" },
];
const DOC_FIELDS = [
  { key: "photo", label: "Profile Photo", color: "#1387ad" },
  { key: "signature", label: "Signature", color: "#10b981" },
  { key: "citizenshipPhoto", label: "Citizenship", color: "#056c8f" },
  { key: "panPhoto", label: "PAN Card", color: "#f59e0b" },
  { key: "licensePhoto", label: "License", color: "#12a2d2" },
  { key: "nationalIdPhoto", label: "National ID", color: "#ef4444" },
];

/* ── Small presentational components ───────────────────────────────── */
const Block: React.FC<{
  title: string;
  icon: React.ReactNode;
  tint: string;
  color: string;
  locked?: boolean;
  editing?: boolean;
  onEdit?: () => void;
  children: React.ReactNode;
}> = ({ title, icon, tint, color, locked, editing, onEdit, children }) => (
  <div className="np-block">
    <div className="np-block-head">
      <div className="np-block-title">
        <span className="np-block-ico" style={{ background: tint, color }}>
          {icon}
        </span>
        {title}
      </div>
      {locked ? (
        <span className="np-lock-pill">Read-only</span>
      ) : !editing ? (
        <button className="np-edit-pill" onClick={onEdit}>
          Edit
        </button>
      ) : null}
    </div>
    {children}
  </div>
);

const StatCard: React.FC<{
  icon: React.ReactNode;
  tint: string;
  color: string;
  label: string;
  value: string;
}> = ({ icon, tint, color, label, value }) => (
  <div className="np-stat">
    <div className="np-stat-ico" style={{ background: tint, color }}>
      {icon}
    </div>
    <div className="np-stat-label">{label}</div>
    <div className="np-stat-value">{value}</div>
  </div>
);

const ContactRow: React.FC<{
  icon: React.ReactNode;
  tint: string;
  color: string;
  label: string;
  value: string;
  href?: string;
}> = ({ icon, tint, color, label, value, href }) => (
  <div className="np-contact-row">
    <div className="np-c-ico" style={{ background: tint, color }}>
      {icon}
    </div>
    <div className="np-c-text">
      <div className="np-c-label">{label}</div>
      {href && value ? (
        <a className="np-c-link" href={href}>
          {value}
        </a>
      ) : (
        <div className="np-c-value">{value || "—"}</div>
      )}
    </div>
  </div>
);

/* ── Main Profile Page ─────────────────────────────────────────────── */
const MyProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, token } = useTeacher();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    url: string;
    label: string;
  } | null>(null);
  const [tab, setTab] = useState("overview");
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);
  const authHeaders = { Authorization: `Bearer ${token}` };

  const showMsg = (text: string, ok = true) => {
    setMsg({ text, ok });
    setTimeout(() => setMsg(null), 3500);
  };

  useEffect(() => {
    if (!user?.teacher_id) {
      setLoading(false);
      return;
    }
    fetch(`${API_URL}/api/teachers/${user.teacher_id}`, {
      headers: authHeaders,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setProfile(data);
      })
      .finally(() => setLoading(false));
  }, [user?.teacher_id]);

  const handleSave = async () => {
    if (!user?.teacher_id || Object.keys(draft).length === 0) {
      setEditingSection(null);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(
        `${API_URL}/api/teachers/${user.teacher_id}/personal`,
        {
          method: "PUT",
          headers: { ...authHeaders, "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        },
      );
      if (res.ok) {
        setProfile((prev) => ({ ...prev, ...draft }));
        showMsg("Saved successfully");
        window.dispatchEvent(new Event("erp_data_changed"));
      } else {
        const d = await res.json().catch(() => ({}));
        showMsg(d.error || "Failed to save", false);
      }
    } finally {
      setSaving(false);
      setEditingSection(null);
      setDraft({});
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.teacher_id) return;
    const formData = new FormData();
    formData.append("photo", file);
    setUploading(true);
    try {
      const res = await fetch(
        `${API_URL}/api/teachers/${user.teacher_id}/upload-photo`,
        { method: "POST", headers: authHeaders, body: formData },
      );
      const data = await res.json();
      if (data.success) {
        setProfile((prev: any) => ({ ...prev, photo: data.photo }));
        showMsg("Photo updated");
      } else showMsg(data.error || "Upload failed", false);
    } finally {
      setUploading(false);
    }
  };

  const startEditing = (s: string) => {
    setEditingSection(s);
    setDraft({});
  };
  const cancelEditing = () => {
    setEditingSection(null);
    setDraft({});
  };
  const changeTab = (t: string) => {
    if (editingSection) cancelEditing();
    setTab(t);
  };
  const handleFieldChange = (f: string, v: string) =>
    setDraft((p) => ({ ...p, [f]: v }));
  const fieldVal = (f: string) =>
    editingSection && draft[f] !== undefined ? draft[f] : profile?.[f] || "";

  /* derived */
  const fullName = profile
    ? `${profile.first_name || ""} ${profile.middle_name ? profile.middle_name + " " : ""}${profile.last_name || ""}`.trim()
    : user?.displayName || "";

  const getPhotoSrc = () => {
    if (!profile?.photo) return "";
    const p = profile.photo;
    if (p.startsWith("http")) return p;
    if (p.startsWith("/")) return `${API_URL}${p}`;
    return `${API_URL}/uploads/teachers/${p}`;
  };
  const getGenderIcon = () => {
    const key = (profile?.gender || "").toLowerCase().trim();
    return ["female", "f", "girl", "woman", "women"].includes(key)
      ? "/assets/Employee-Female-Icon.png"
      : "/assets/Employee-Male-Icon.png";
  };
  const hasPhoto = !!getPhotoSrc();
  const availableDocs = DOC_FIELDS.filter(
    (d) =>
      profile?.[d.key] &&
      !profile[d.key].includes("undefined") &&
      !profile[d.key].includes("null"),
  );
  const getDocUrl = (path: string) =>
    path.startsWith("http")
      ? path
      : `${API_URL}${path.startsWith("/") ? path : "/" + path}`;
  const completion = Math.round(
    (CORE_FIELDS.filter((f) => profile?.[f]).length / CORE_FIELDS.length) * 100,
  );
  const emailVal =
    profile?.email || profile?.personal_email || profile?.office_email || "";

  const renderFields = (fields: [string, string][], group: string | null) => {
    const editing = group !== null && editingSection === group;
    return (
      <div className={`np-grid${editing ? " single" : ""}`}>
        {fields.map(([lbl, f]) => (
          <div
            key={f}
            className={`np-cell${!editing && FULL_FIELDS.has(f) ? " full" : ""}`}
          >
            <div className="np-cell-label">{lbl}</div>
            {editing ? (
              <input
                className="np-cell-input"
                value={fieldVal(f)}
                onChange={(e) => handleFieldChange(f, e.target.value)}
              />
            ) : (
              <div className="np-cell-value">{profile?.[f] || "—"}</div>
            )}
          </div>
        ))}
      </div>
    );
  };

  const renderOverview = () => {
    const facts = (
      [
        ["Blood", profile?.blood_group],
        ["Gender", profile?.gender],
        ["Marital", profile?.marital_status],
        ["Nationality", profile?.nationality],
        ["Qualification", profile?.qualification],
      ] as [string, string][]
    ).filter(([, v]) => v);
    return (
      <>
        {completion < 100 && (
          <div className="np-hint">
            <Sparkles size={16} />
            <span>
              Your profile is <b>{completion}%</b> complete — add missing
              details to reach 100%.
            </span>
          </div>
        )}
        <div className="np-stats">
          <StatCard
            icon={<Briefcase size={15} />}
            tint="var(--section-head)"
            color="var(--primary-hover)"
            label="Designation"
            value={profile?.designation || "Not set"}
          />
          <StatCard
            icon={<Award size={15} />}
            tint="#f59e0b1a"
            color="#b45309"
            label="Department"
            value={profile?.department || "General"}
          />
          <StatCard
            icon={<Calendar size={15} />}
            tint="#12a2d21f"
            color="var(--primary)"
            label="Joined"
            value={profile?.join_date || "N/A"}
          />
          <StatCard
            icon={<BadgeCheck size={15} />}
            tint="#10b9811a"
            color="var(--green-hover)"
            label="Status"
            value={profile?.status || "Active"}
          />
        </div>
        <div className="np-block">
          <div className="np-block-head">
            <div className="np-block-title">
              <span
                className="np-block-ico"
                style={{
                  background: "var(--section-head)",
                  color: "var(--primary-hover)",
                }}
              >
                <Phone size={14} />
              </span>
              Reach me
            </div>
          </div>
          <ContactRow
            icon={<Phone size={16} />}
            tint="#10b9811a"
            color="var(--green-hover)"
            label="Mobile"
            value={profile?.contact_no || ""}
            href={profile?.contact_no ? `tel:${profile.contact_no}` : undefined}
          />
          <ContactRow
            icon={<Mail size={16} />}
            tint="var(--section-head)"
            color="var(--primary-hover)"
            label="Email"
            value={emailVal}
            href={emailVal ? `mailto:${emailVal}` : undefined}
          />
          <ContactRow
            icon={<MapPin size={16} />}
            tint="#f59e0b1a"
            color="#b45309"
            label="Permanent Address"
            value={profile?.perm_address || ""}
          />
        </div>
        {facts.length > 0 && (
          <div className="np-block">
            <div className="np-block-head">
              <div className="np-block-title">
                <span
                  className="np-block-ico"
                  style={{
                    background: "var(--gray-header)",
                    color: "var(--text-mid)",
                  }}
                >
                  <User size={14} />
                </span>
                Quick facts
              </div>
            </div>
            <div className="np-facts">
              {facts.map(([l, v]) => (
                <span key={l} className="np-fact">
                  {l}
                  <b>{v}</b>
                </span>
              ))}
            </div>
          </div>
        )}
      </>
    );
  };

  const renderDocs = () =>
    availableDocs.length > 0 ? (
      <>
        <div className="np-docs">
          {availableDocs.map((d) => {
            const url = getDocUrl(profile![d.key]);
            const isImg = /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(url);
            return (
              <div
                key={d.key}
                className="np-doc"
                onClick={() => setPreviewDoc({ url, label: d.label })}
              >
                <div
                  className="np-doc-thumb"
                  style={
                    !isImg
                      ? { background: `${d.color}14`, color: d.color }
                      : undefined
                  }
                >
                  {isImg ? (
                    <img
                      src={url}
                      alt={d.label}
                      loading="lazy"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display =
                          "none";
                      }}
                    />
                  ) : (
                    <FileText size={28} />
                  )}
                </div>
                <div className="np-doc-foot">
                  <span className="np-doc-name">{d.label}</span>
                  <span className="np-doc-view">View</span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="np-docs-note">Tap a document to preview</div>
      </>
    ) : (
      <div className="np-empty">
        <Upload size={26} />
        <div>No documents uploaded yet</div>
      </div>
    );

  if (loading) {
    return (
      <div className="np-page">
        <style>{styles}</style>
        <div className="np-cover">
          <div className="np-cover-dots" />
          <button
            className="np-back"
            onClick={() => navigate("/mobile-app/dashboard")}
          >
            Back
          </button>
        </div>
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Spinner size="lg" text="Loading profile..." textPosition="bottom" />
        </div>
      </div>
    );
  }

  return (
    <div className="np-page">
      <style>{styles}</style>
      <div className="np-scroll">
        {/* Cover + text back button (no duplicate name header) */}
        <div className="np-cover">
          <div className="np-cover-dots" />
          <button
            className="np-back"
            onClick={() => navigate("/mobile-app/dashboard")}
          >
            Back
          </button>
        </div>

        {/* ID card */}
        <div className="np-idcard">
          <div className="np-idrow">
            <div
              className="np-avatar"
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? (
                <div className="np-avatar-loading">
                  <Spinner size="sm" color="#ffffff" inline />
                </div>
              ) : hasPhoto ? (
                <img
                  src={getPhotoSrc()}
                  alt="Profile"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).onerror = null;
                    (e.currentTarget as HTMLImageElement).src = getGenderIcon();
                  }}
                />
              ) : (
                <img src={getGenderIcon()} alt="Gender icon" />
              )}
              <span className="np-cam">
                <Camera size={13} />
              </span>
            </div>
            <div className="np-idinfo">
              <h2 className="np-name">{fullName || "Teacher"}</h2>
              <div className="np-role">
                {profile?.designation || "Teacher"} ·{" "}
                {profile?.department || "General"}
              </div>
              <div className="np-chips">
                <span className="np-chip green">
                  {profile?.status || "Active"}
                </span>
                <span className="np-chip slate">
                  ID: {profile?.employee_code || profile?.id || "—"}
                </span>
                {user?.role === "coordinator" && (
                  <span className="np-chip blue">Coordinator</span>
                )}
              </div>
            </div>
          </div>

          <div className="np-complete">
            <div className="np-complete-top">
              <span>Profile completion</span>
              <b>{completion}%</b>
            </div>
            <div className="np-bar">
              <div
                className="np-bar-fill"
                style={{ width: `${completion}%` }}
              />
            </div>
          </div>

          <div className="np-actions">
            <a
              className="np-action"
              href={
                profile?.contact_no ? `tel:${profile.contact_no}` : undefined
              }
            >
              Call
            </a>
            <a
              className="np-action"
              href={emailVal ? `mailto:${emailVal}` : undefined}
            >
              Email
            </a>
            <button
              className="np-action primary"
              onClick={() => changeTab("docs")}
            >
              Docs ({availableDocs.length})
            </button>
          </div>
        </div>
        <input
          type="file"
          ref={fileInputRef}
          style={{ display: "none" }}
          accept="image/*"
          onChange={handlePhotoUpload}
        />

        {/* Sticky tabs (text only) */}
        <div className="np-tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={`np-tab${tab === t.id ? " active" : ""}`}
              onClick={() => changeTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="np-content" key={tab}>
          {tab === "overview" && renderOverview()}

          {tab === "personal" && (
            <>
              <Block
                title="Personal Details"
                icon={<User size={14} />}
                tint="var(--section-head)"
                color="var(--primary-hover)"
                editing={editingSection === "personal"}
                onEdit={() => startEditing("personal")}
              >
                {renderFields(PERSONAL_FIELDS, "personal")}
              </Block>
              <Block
                title="Emergency Contact"
                icon={<Heart size={14} />}
                tint="#ef44441a"
                color="var(--red-hover)"
                editing={editingSection === "emergency"}
                onEdit={() => startEditing("emergency")}
              >
                {renderFields(EMERGENCY_FIELDS, "emergency")}
              </Block>
            </>
          )}

          {tab === "contact" && (
            <Block
              title="Contact Information"
              icon={<Phone size={14} />}
              tint="#10b9811a"
              color="var(--green-hover)"
              editing={editingSection === "contact"}
              onEdit={() => startEditing("contact")}
            >
              {renderFields(CONTACT_FIELDS, "contact")}
            </Block>
          )}

          {tab === "work" && (
            <>
              <Block
                title="Official Details"
                icon={<Briefcase size={14} />}
                tint="#f59e0b1a"
                color="#b45309"
                locked
              >
                {renderFields(OFFICIAL_FIELDS, null)}
              </Block>
              <Block
                title="Education & Qualifications"
                icon={<GraduationCap size={14} />}
                tint="var(--section-head)"
                color="var(--primary-hover)"
                editing={editingSection === "education"}
                onEdit={() => startEditing("education")}
              >
                {renderFields(EDU_FIELDS, "education")}
              </Block>
            </>
          )}

          {tab === "bank" && (
            <Block
              title="Identification & Banking"
              icon={<Landmark size={14} />}
              tint="#12a2d21f"
              color="var(--primary)"
              editing={editingSection === "banking"}
              onEdit={() => startEditing("banking")}
            >
              {renderFields(BANK_FIELDS, "banking")}
            </Block>
          )}

          {tab === "docs" && renderDocs()}
        </div>
      </div>

      {/* Floating save bar while editing (white, no black) */}
      {editingSection && (
        <div className="np-editbar">
          <div className="np-editbar-info">
            <b>Editing {EDIT_LABELS[editingSection]}</b>
            <span>{Object.keys(draft).length} field(s) changed</span>
          </div>
          <button className="np-btn-discard" onClick={cancelEditing}>
            Discard
          </button>
          <button
            className="np-btn-savebar"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      )}

      {/* Toast */}
      {msg && (
        <div
          className={`np-toast ${msg.ok ? "success" : "error"}${editingSection ? " lifted" : ""}`}
        >
          {msg.ok ? <CheckCircle size={15} /> : <AlertTriangle size={15} />}
          {msg.text}
        </div>
      )}

      {/* Bottom-sheet document preview */}
      {previewDoc && (
        <div className="np-overlay" onClick={() => setPreviewDoc(null)}>
          <div className="np-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="np-sheet-grab" />
            <div className="np-sheet-head">
              <h3>{previewDoc.label}</h3>
              <button
                className="np-sheet-close"
                onClick={() => setPreviewDoc(null)}
              >
                Close
              </button>
            </div>
            <div className="np-sheet-body">
              {/\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(previewDoc.url) ? (
                <img src={previewDoc.url} alt={previewDoc.label} />
              ) : (
                <iframe src={previewDoc.url} title={previewDoc.label} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ── Styles ───────────────────────────────────────────────────────── */
const styles = `
  :root {
    --primary: #1387ad;
    --primary-hover: #056c8f;
    --section-head: #12a2d23b;
    --secondary: #1e293b;
    --secondary-hover: #0f172a;
    --green: #10b981;
    --green-hover: #059669;
    --red: #ef4444;
    --red-hover: #dc2626;
    --gray-border: #e2e8f0;
    --gray-header: #f8fafc;
    --text-dark: #1e293b;
    --text-mid: #475569;
    --text-light: #94a3b8;
    --white: #ffffff;
    --page-bg: #f0f2f5;
  }

  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes npFade { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:none; } }
  @keyframes npPop { from { transform:translateY(18px); opacity:0; } to { transform:none; opacity:1; } }
  @keyframes npToastIn { from { transform:translate(-50%,14px); opacity:0; } to { transform:translate(-50%,0); opacity:1; } }
  @keyframes npSheetIn { from { transform:translateY(80px); opacity:.5; } to { transform:none; opacity:1; } }

  .np-page { height:100vh; height:100dvh; display:flex; flex-direction:column; overflow:hidden; background:var(--page-bg); }
  .np-scroll { flex:1; overflow-y:auto; -webkit-overflow-scrolling:touch; }

  /* Cover + text back button */
  .np-cover { position:relative; height:150px; overflow:hidden;
    background:linear-gradient(115deg, var(--primary-hover) 0%, var(--primary) 45%, #12a2d2 100%); }
  .np-cover::before { content:""; position:absolute; width:220px; height:220px; border-radius:50%; background:rgba(255,255,255,.10); top:-100px; right:-60px; }
  .np-cover::after { content:""; position:absolute; width:160px; height:160px; border-radius:50%; background:rgba(255,255,255,.07); bottom:-90px; left:-40px; }
  .np-cover-dots { position:absolute; inset:0; background-image:radial-gradient(rgba(255,255,255,.22) 1px, transparent 1.4px); background-size:16px 16px; opacity:.45; }
  .np-back { position:absolute; top:14px; left:14px; z-index:10; height:34px; padding:0 16px; border-radius:999px; border:none;
    background:rgba(255,255,255,.18); color:#fff; font-size:12px; font-weight:700; letter-spacing:.2px;
    display:flex; align-items:center; justify-content:center; cursor:pointer; font-family:inherit;
    backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); transition:background .2s; }
  .np-back:active { background:rgba(255,255,255,.32); }

  /* ID card */
  .np-idcard { margin:-64px 14px 0; background:var(--white); border-radius:20px; box-shadow:0 12px 32px rgba(8,64,84,.14); padding:16px; position:relative; z-index:5; }
  .np-idrow { display:flex; gap:14px; align-items:center; }
  .np-avatar { position:relative; width:78px; height:78px; flex-shrink:0; cursor:pointer; }
  .np-avatar img { width:100%; height:100%; border-radius:24px; object-fit:cover; border:2.5px solid #e6f4f9; box-shadow:0 6px 16px rgba(19,135,173,.30); background:var(--gray-header); }
  .np-avatar-loading { width:100%; height:100%; border-radius:24px; background:#e6f4f9; color:var(--primary); display:flex; align-items:center; justify-content:center; }
  .np-cam { position:absolute; right:-5px; bottom:-5px; width:29px; height:29px; border-radius:50%;
    background:linear-gradient(135deg, var(--primary), var(--primary-hover)); color:#fff; display:flex; align-items:center; justify-content:center;
    border:2px solid #fff; box-shadow:0 3px 8px rgba(15,23,42,.25); }
  .np-idinfo { min-width:0; flex:1; }
  .np-name { margin:0; font-size:17px; font-weight:800; color:var(--text-dark); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .np-role { font-size:12px; color:var(--text-mid); font-weight:600; margin-top:3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .np-chips { display:flex; gap:6px; margin-top:8px; flex-wrap:wrap; }
  .np-chip { font-size:10px; font-weight:800; padding:3.5px 10px; border-radius:999px; letter-spacing:.3px; text-transform:uppercase; }
  .np-chip.green { background:#10b9811a; color:var(--green-hover); }
  .np-chip.blue { background:var(--section-head); color:var(--primary-hover); }
  .np-chip.slate { background:var(--gray-header); color:var(--text-mid); text-transform:none; }

  .np-complete { margin-top:14px; }
  .np-complete-top { display:flex; justify-content:space-between; align-items:center; font-size:11px; font-weight:700; color:var(--text-mid); margin-bottom:6px; }
  .np-complete-top b { color:var(--primary-hover); font-size:12px; }
  .np-bar { height:7px; border-radius:99px; background:#e5ebef; overflow:hidden; }
  .np-bar-fill { height:100%; border-radius:99px; background:linear-gradient(90deg, var(--primary-hover), var(--primary) 55%, #12a2d2); transition:width .6s ease; }

  /* Text-only action buttons */
  .np-actions { display:flex; gap:9px; margin-top:14px; }
  .np-action { flex:1; display:flex; align-items:center; justify-content:center; padding:10px 0; border-radius:13px;
    border:1px solid var(--gray-border); background:var(--gray-header); font-size:12.5px; font-weight:700; color:var(--text-mid);
    cursor:pointer; text-decoration:none; transition:transform .12s; font-family:inherit; }
  .np-action:active { transform:scale(.97); }
  .np-action.primary { background:linear-gradient(135deg, var(--primary), var(--primary-hover)); border-color:transparent; color:#fff; box-shadow:0 5px 14px rgba(19,135,173,.35); }

  /* Sticky tabs — active is primary teal, not black */
  .np-tabs { position:sticky; top:0; z-index:30; display:flex; gap:8px; padding:12px 14px 10px; overflow-x:auto;
    background:rgba(240,242,245,.92); backdrop-filter:blur(12px); -webkit-backdrop-filter:blur(12px); scrollbar-width:none; }
  .np-tabs::-webkit-scrollbar { display:none; }
  .np-tab { padding:8px 16px; border-radius:999px; font-size:12.5px; font-weight:700;
    color:var(--text-mid); background:var(--white); border:1px solid var(--gray-border); white-space:nowrap; cursor:pointer; transition:all .18s; font-family:inherit; }
  .np-tab.active { background:var(--primary); color:#fff; border-color:var(--primary); box-shadow:0 5px 12px rgba(19,135,173,.35); }

  .np-content { padding:2px 14px 130px; animation:npFade .28s ease; }

  /* Blocks */
  .np-block { background:var(--white); border-radius:18px; border:1px solid var(--gray-border); padding:14px; margin-bottom:12px; box-shadow:0 1px 3px rgba(15,23,42,.04); }
  .np-block-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; }
  .np-block-title { display:flex; align-items:center; gap:8px; font-size:13px; font-weight:800; color:var(--text-dark); }
  .np-block-ico { width:27px; height:27px; border-radius:9px; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
  .np-edit-pill { font-size:11.5px; font-weight:800; color:var(--primary-hover); background:var(--section-head); border:none; padding:6px 14px; border-radius:999px; cursor:pointer; font-family:inherit; }
  .np-lock-pill { font-size:10px; font-weight:700; color:var(--text-light); background:var(--gray-header); padding:4.5px 10px; border-radius:999px; }

  /* Field grid */
  .np-grid { display:grid; grid-template-columns:1fr 1fr; gap:9px; }
  .np-grid.single { grid-template-columns:1fr; }
  .np-cell { background:var(--gray-header); border:1px solid #edf1f5; border-radius:13px; padding:10px 12px; }
  .np-cell.full { grid-column:1 / -1; }
  .np-cell-label { font-size:9.5px; font-weight:800; letter-spacing:.7px; text-transform:uppercase; color:var(--text-light); margin-bottom:4px; }
  .np-cell-value { font-size:13px; font-weight:600; color:var(--text-dark); word-break:break-word; line-height:1.4; }
  .np-cell-input { width:100%; border:1.5px solid #12a2d266; border-radius:9px; padding:8px 10px; font-size:13px; background:#fff; outline:none; font-family:inherit; color:var(--text-dark); }
  .np-cell-input:focus { border-color:var(--primary); box-shadow:0 0 0 3px rgba(19,135,173,.15); }

  /* Stats */
  .np-stats { display:grid; grid-template-columns:1fr 1fr; gap:9px; margin-bottom:12px; }
  .np-stat { background:var(--white); border:1px solid var(--gray-border); border-radius:16px; padding:13px; box-shadow:0 1px 3px rgba(15,23,42,.04); }
  .np-stat-ico { width:31px; height:31px; border-radius:10px; display:flex; align-items:center; justify-content:center; margin-bottom:9px; }
  .np-stat-label { font-size:9.5px; font-weight:800; letter-spacing:.7px; text-transform:uppercase; color:var(--text-light); }
  .np-stat-value { font-size:13.5px; font-weight:700; color:var(--text-dark); margin-top:3px; word-break:break-word; line-height:1.35; }

  /* Contact rows */
  .np-contact-row { display:flex; align-items:center; gap:12px; padding:10px 0; border-bottom:1px dashed var(--gray-border); }
  .np-contact-row:last-child { border-bottom:none; padding-bottom:2px; }
  .np-c-ico { width:37px; height:37px; border-radius:12px; flex-shrink:0; display:flex; align-items:center; justify-content:center; }
  .np-c-text { min-width:0; flex:1; }
  .np-c-label { font-size:9.5px; font-weight:800; letter-spacing:.7px; text-transform:uppercase; color:var(--text-light); }
  .np-c-value { font-size:13px; font-weight:700; color:var(--text-dark); word-break:break-all; margin-top:2px; }
  .np-c-link { font-size:13px; font-weight:700; color:var(--primary-hover); word-break:break-all; margin-top:2px; display:inline-block; text-decoration:none; }

  /* Facts / hint */
  .np-facts { display:flex; flex-wrap:wrap; gap:7px; }
  .np-fact { font-size:11.5px; color:var(--text-mid); background:var(--gray-header); border:1px solid var(--gray-border); padding:7px 12px; border-radius:999px; font-weight:600; }
  .np-fact b { color:var(--text-dark); font-weight:700; margin-left:4px; }
  .np-hint { display:flex; gap:10px; align-items:flex-start; background:#12a2d21f; border:1px solid #12a2d24d; border-radius:14px; padding:12px 14px; margin-bottom:12px; font-size:12px; color:var(--text-mid); line-height:1.45; }
  .np-hint svg { flex-shrink:0; margin-top:1px; color:var(--primary); }
  .np-hint b { color:var(--primary-hover); }

  /* Docs */
  .np-docs { display:grid; grid-template-columns:1fr 1fr; gap:11px; }
  .np-doc { border-radius:16px; overflow:hidden; border:1px solid var(--gray-border); background:var(--white); cursor:pointer; box-shadow:0 1px 3px rgba(15,23,42,.04); }
  .np-doc-thumb { height:92px; background:var(--gray-header); display:flex; align-items:center; justify-content:center; overflow:hidden; }
  .np-doc-thumb img { width:100%; height:100%; object-fit:cover; }
  .np-doc-foot { padding:9px 11px; display:flex; align-items:center; justify-content:space-between; gap:6px; }
  .np-doc-name { font-size:11.5px; font-weight:700; color:var(--text-mid); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .np-doc-view { font-size:11px; font-weight:800; color:var(--primary); flex-shrink:0; }
  .np-docs-note { font-size:11px; color:var(--text-light); margin-top:12px; text-align:center; }
  .np-empty { text-align:center; padding:38px 16px; color:var(--text-light); font-size:13px; background:var(--white); border-radius:18px; border:1px dashed var(--gray-border); }
  .np-empty svg { margin-bottom:10px; opacity:.6; }

  /* Floating save bar — white card, no black */
  .np-editbar { position:fixed; left:14px; right:14px; bottom:calc(14px + env(safe-area-inset-bottom, 0px)); z-index:80;
    background:var(--white); border:1px solid var(--gray-border); border-radius:18px; padding:10px 10px 10px 16px;
    display:flex; gap:9px; align-items:center; box-shadow:0 14px 34px rgba(15,23,42,.16); animation:npPop .25s ease; }
  .np-editbar-info { flex:1; min-width:0; display:flex; flex-direction:column; gap:1px; }
  .np-editbar-info b { color:var(--text-dark); font-size:12.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .np-editbar-info span { color:var(--text-light); font-size:10.5px; font-weight:600; }
  .np-btn-discard { background:var(--gray-header); color:var(--text-mid); border:1px solid var(--gray-border); border-radius:12px; padding:10px 13px; font-size:12px; font-weight:700; cursor:pointer; font-family:inherit; }
  .np-btn-savebar { background:linear-gradient(135deg, var(--primary), var(--primary-hover)); color:#fff; border:none; border-radius:12px; padding:10px 18px;
    font-size:12.5px; font-weight:800; cursor:pointer; font-family:inherit; box-shadow:0 4px 12px rgba(19,135,173,.4); }
  .np-btn-savebar:disabled { opacity:.55; cursor:not-allowed; }

  /* Toast — white pill, no black */
  .np-toast { position:fixed; bottom:calc(24px + env(safe-area-inset-bottom, 0px)); left:50%; transform:translateX(-50%); z-index:200;
    background:var(--white); color:var(--text-dark); border:1px solid var(--gray-border); padding:11px 18px; border-radius:999px;
    font-size:12.5px; font-weight:700; display:flex; gap:8px; align-items:center;
    box-shadow:0 12px 30px rgba(15,23,42,.18); animation:npToastIn .3s ease; max-width:calc(100% - 40px); }
  .np-toast.lifted { bottom:calc(96px + env(safe-area-inset-bottom, 0px)); }
  .np-toast.success svg { color:var(--green); }
  .np-toast.error svg { color:var(--red); }

  /* Bottom-sheet preview — light body, no black */
  .np-overlay { position:fixed; inset:0; background:rgba(15,23,42,.45); z-index:300; display:flex; align-items:flex-end; justify-content:center; backdrop-filter:blur(4px); -webkit-backdrop-filter:blur(4px); }
  .np-sheet { width:100%; max-width:560px; height:84vh; background:var(--white); border-radius:24px 24px 0 0; display:flex; flex-direction:column; overflow:hidden; animation:npSheetIn .32s cubic-bezier(.2,.8,.2,1); }
  .np-sheet-grab { width:38px; height:4px; border-radius:99px; background:var(--gray-border); margin:9px auto 0; flex-shrink:0; }
  .np-sheet-head { display:flex; align-items:center; justify-content:space-between; padding:12px 16px; border-bottom:1px solid var(--gray-border); flex-shrink:0; }
  .np-sheet-head h3 { margin:0; font-size:15px; font-weight:800; color:var(--text-dark); }
  .np-sheet-close { background:var(--gray-header); border:1px solid var(--gray-border); color:var(--text-mid); font-size:12px; font-weight:700; padding:7px 14px; border-radius:999px; cursor:pointer; font-family:inherit; }
  .np-sheet-body { flex:1; background:var(--page-bg); display:flex; align-items:center; justify-content:center; overflow:auto; padding:14px; }
  .np-sheet-body img { max-width:100%; max-height:100%; object-fit:contain; border-radius:10px; }
  .np-sheet-body iframe { width:100%; height:100%; min-height:52vh; border:none; background:#fff; border-radius:10px; }
`;

export default MyProfilePage;

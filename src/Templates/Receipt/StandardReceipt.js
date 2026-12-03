import { numberToWordsNPR } from "../../utils/numberToWords";

export const templateMeta = {
  id: "standard-receipt",
  label: "Standard Fee Receipt",
  type: "receipt",
};

export function buildHTML({ receipt = {}, schoolInfo = {} } = {}) {
  /* ── resolve logo URL ── */
  let logoUrl = schoolInfo.logo || schoolInfo.document_logo || "";
  if (logoUrl && !logoUrl.startsWith("http") && !logoUrl.startsWith("data:")) {
    const base = schoolInfo.baseUrl || "";
    logoUrl = `${base}${logoUrl.startsWith("/") ? "" : "/"}${logoUrl}`;
  }

  /* ── school info (from Company Details) ── */
  const fullSchoolName =
    schoolInfo.name || schoolInfo.school_name || schoolInfo.displayName || "";
  const schoolAddress = schoolInfo.address || "";
  const schoolPhone = schoolInfo.phone || schoolInfo.contact || "";
  const schoolEmail = schoolInfo.email || "";
  const schoolPanNo =
    schoolInfo.panNo || schoolInfo.pan_vat || schoolInfo.pan_number || "";

  /* ── student / receipt ── */
  const stu = receipt.student || {};
  const studentName =
    stu.name || `${stu.first_name || ""} ${stu.last_name || ""}`.trim();
  const items = receipt.items || [];

  const totalAmount = Number(receipt.total_amount || 0);
  const totalDiscount = Number(receipt.total_discount || 0);
  const totalPaid = Number(receipt.total_paid || 0);
  const dueAmount = receipt.due_amount != null ? Number(receipt.due_amount) : 0;

  const fmt = (n) =>
    Number(n || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;");

  /* ── fee rows ── */
  const itemRowsHtml = items
    .map(
      (it, i) => `
    <tr>
      <td class="sno">${i + 1}.</td>
      <td class="par">${esc(it.name)}</td>
      <td class="amt">${fmt(it.amount)}</td>
    </tr>`,
    )
    .join("");

  /* ── amount in words ── */
  const rawWords = (numberToWordsNPR(totalPaid || 0) || "").toString();
  const cleaned = rawWords
    .replace(/\bRupees?\b/gi, "")
    .replace(/\bOnly\b/gi, "")
    .trim()
    .replace(/\s+/g, " ");
  const amountInWords = cleaned ? `${cleaned} Only` : "Zero Only";

  /* ── contact line ── */
  const contactLine = [
    schoolPhone ? `Phone: ${esc(schoolPhone)}` : "",
    schoolEmail ? `E-mail: ${esc(schoolEmail)}` : "",
  ]
    .filter(Boolean)
    .join(" | ");

  const receiptDate = receipt.date || "";
  const reprintDate = receipt.reprint_date || "";

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<title>Receipt ${esc(receipt.receipt_no || "")}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Besley:wght@700;800;900&family=Merriweather:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0;}
html,body{
  background:#fff;
  font-family:'Merriweather',Georgia,serif;
  color:#000;
  font-size:11px;
}

/* Outer Receipt Frame */
.page{
  width:210mm;
  min-height:148mm;
  margin:0 auto;
  background:#fff;
  border:1.2px solid #000;
  padding:3mm 5mm 4mm 5mm;
  display:flex;
  flex-direction:column;
}

/* ── HEADER ── */
.hdr{
  width:100%;
  border-bottom:1.2px solid #000;
  padding-bottom:1.5mm;
  margin-bottom:2.5mm;
}

/* Top Section: Logo (40mm) | School details (1fr centered) | Date (40mm right aligned) */
.hdr-top{
  display:grid;
  grid-template-columns: 40mm 1fr 40mm;
  align-items:end;
  width:100%;
}

.hdr-logo-cell{
  display:flex;
  align-items:flex-start;
  align-self:flex-start;
}

.hdr-logo{
  width:46px;
  height:46px;
  object-fit:contain;
}

.hdr-center{
  text-align:center;
  padding:0 2mm;
}

.sname{
  font-family:'Besley',serif;
  font-weight:900;
  font-size:15px;
  text-transform:uppercase;
  letter-spacing:0.2px;
  line-height:1.2;
  white-space:nowrap;
}

.saddr{
  font-family:'Monotype Corsiva','Segoe Script',cursive;
  font-style:italic;
  font-size:12.5px;
  font-weight:400;
  margin-top:1px;
  line-height:1.2;
}

.sphone{
  font-size:10px;
  margin-top:1px;
  line-height:1.2;
}

.hdr-date{
  text-align:right;
  font-size:11px;
  font-weight:600;
  white-space:nowrap;
  line-height:1.2;
}

/* Bottom Header Line: Pan No | Receipt Bill | Receipt No */
.hdr-bot{
  display:flex;
  justify-content:space-between;
  align-items:baseline;
  width:100%;
  margin-top:1.5mm;
}

.hdr-pan{
  min-width:40mm;
  font-size:11px;
  font-weight:600;
}

.hdr-title{
  flex:1;
  text-align:center;
  font-family:'Monotype Corsiva','Segoe Script',cursive;
  font-style:italic;
  font-size:20px;
  font-weight:400;
  line-height:1;
}

.hdr-recno{
  min-width:40mm;
  text-align:right;
  font-size:11px;
  font-weight:600;
}

/* ── BODY SPLIT ── */
.body{
  display:flex;
  flex:1;
}

/* Left Column: Table */
.left{
  width:50%;
  border-right:1.2px solid #000;
  padding-right:3.5mm;
  display:flex;
  flex-direction:column;
}

table.ft{
  width:100%;
  border-collapse:collapse;
  font-size:11px;
}

table.ft th, table.ft td{
  border:1px solid #000;
  padding:1.4mm 2mm;
  vertical-align:middle;
}

table.ft thead th{
  font-weight:700;
  background:#fff;
  text-align:center;
}

.sno{
  width:12%;
  text-align:center;
}

.par{
  width:60%;
  text-align:left;
}

.amt{
  width:28%;
  text-align:right;
}

.tfl{
  font-weight:700;
  text-align:right;
  border:1px solid #000;
}

.tfa{
  font-weight:700;
  text-align:right;
  border:1px solid #000;
}

/* Right Column: Student Details & Signatures */
.right{
  width:50%;
  padding-left:4mm;
  display:flex;
  flex-direction:column;
  justify-content:space-between;
}

.sdet{
  display:flex;
  flex-direction:column;
  gap:1.8mm;
}

.drow{
  display:flex;
  align-items:flex-end;
  font-size:11.5px;
  width:100%;
}

.drow .lb{
  white-space:nowrap;
  font-weight:400;
}

.drow .vl{
  flex:1;
  font-weight:700;
  border-bottom:1px dotted #000;
  margin-left:3px;
  padding-bottom:1px;
  min-height:14px;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}

.dinline{
  display:flex;
  gap:6px;
  align-items:flex-end;
  font-size:11.5px;
  width:100%;
}

.dinline .seg{
  display:flex;
  align-items:flex-end;
}

.dinline .seg.grow{
  flex:1;
  min-width:0;
}

.dinline .seg .lb{
  white-space:nowrap;
  font-weight:400;
}

.dinline .seg .vl{
  flex:1;
  font-weight:700;
  border-bottom:1px dotted #000;
  margin-left:3px;
  padding-bottom:1px;
  min-height:14px;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}

/* Due / Words / Remarks */
.due-block{
  margin-top:2.5mm;
  display:flex;
  flex-direction:column;
  gap:1.5mm;
}

.due-line{
  font-size:12.5px;
}

.due-line strong{
  font-weight:700;
}

.words-line{
  font-size:10.5px;
  font-style:italic;
  line-height:1.3;
}

.remarks-line{
  font-size:10.5px;
  font-style:italic;
}

/* Signature */
.sig{
  width:100%;
  margin-top:auto;
  padding-top:3mm;
}

.signature-block{
  width:38mm;
  margin-left:auto;
  text-align:center;
}

.sig-line{
  border-top:1px dotted #000;
  margin-bottom:1.5mm;
}

.sig-row{
  display:flex;
  align-items:flex-end;
  justify-content:space-between;
  width:100%;
}

.reprint-date{
  align-self:flex-end;
  font-size:10.5px;
  font-weight:600;
  white-space:nowrap;
}

.sig-label{
  font-size:11px;
  font-style:italic;
  font-weight:600;
}

.sig-name{
  font-size:11px;
  font-weight:700;
}

@media print{
  html,body{ background:#fff; }
  .page{ margin:0 auto; border:1.2px solid #000; }
  @page{ size:210mm 148mm; margin:0; }
}
</style>
</head>
<body>
<div class="page">

  <!-- ── HEADER ── -->
  <div class="hdr">
    <div class="hdr-top">
      <div class="hdr-logo-cell">
        ${logoUrl ? `<img class="hdr-logo" src="${logoUrl}" crossorigin="anonymous" alt=""/>` : ""}
      </div>
      
      <div class="hdr-center">
        <div class="sname">${esc(fullSchoolName)}</div>
        ${schoolAddress ? `<div class="saddr">${esc(schoolAddress)}</div>` : ""}
        ${contactLine ? `<div class="sphone">${contactLine}</div>` : ""}
      </div>
      
      <div class="hdr-date">
        Date: ${esc(receiptDate)}
      </div>
    </div>
    
    <div class="hdr-bot">
      <div class="hdr-pan">${schoolPanNo ? `Pan No.:${esc(schoolPanNo)}` : ""}</div>
      <div class="hdr-title">Receipt Bill</div>
      <div class="hdr-recno">Receipt No.:${esc(receipt.receipt_no || "")}</div>
    </div>
  </div>

  <!-- ── BODY ── -->
  <div class="body">
    <!-- Left Table -->
    <div class="left">
      <table class="ft">
        <thead>
          <tr>
            <th class="sno">S.No</th>
            <th class="par">Particulars</th>
            <th class="amt">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="2" class="tfl">Grand Total</td>
            <td class="tfa">${fmt(totalAmount)}</td>
          </tr>
          <tr>
            <td colspan="2" class="tfl">Discount</td>
            <td class="tfa">${fmt(totalDiscount)}</td>
          </tr>
          <tr>
            <td colspan="2" class="tfl">Payment</td>
            <td class="tfa">${fmt(totalPaid)}</td>
          </tr>
        </tfoot>
      </table>
    </div>

    <!-- Right Student Details -->
    <div class="right">
      <div class="sdet">
        <div class="drow">
          <span class="lb">Name of Student:&nbsp;</span>
          <span class="vl">${esc(studentName)}</span>
        </div>
        
        <div class="dinline">
          <div class="seg grow">
            <span class="lb">Class:&nbsp;</span>
            <span class="vl">${esc(stu.class_name || "")}</span>
          </div>
          <div class="seg" style="min-width:32mm;">
            <span class="lb">ID:&nbsp;</span>
            <span class="vl">${esc(stu.registration_no || stu.id || "")}</span>
          </div>
        </div>
        
        <div class="dinline">
          <div class="seg grow">
            <span class="lb">Bill Up To:&nbsp;</span>
            <span class="vl">${esc(receipt.bill_upto || "")}</span>
          </div>
          <div class="seg" style="min-width:32mm;">
            <span class="lb">Ledg. No:&nbsp;</span>
            <span class="vl">${esc(stu.ledger_pana_no || "")}</span>
          </div>
        </div>
      </div>

      <div class="due-block">
        <div class="due-line">Due: <strong>${fmt(dueAmount)}</strong></div>
        <div class="words-line">In Word: <em>${esc(amountInWords)}!</em></div>
        <div class="remarks-line">Remarks: <em>${esc(receipt.remarks || "")}</em></div>
      </div>

      <div class="sig">
        <div class="sig-row">
          ${reprintDate ? `<div class="reprint-date">Re-print Date: ${esc(reprintDate)}</div>` : ""}
          <div class="signature-block">
            <div class="sig-line"></div>
            <div class="sig-label">Signature</div>
            <div class="sig-name">${esc(receipt.received_by || "Admin")}</div>
          </div>
        </div>
      </div>
    </div>
  </div>

</div>
<script>
  window.onload = function(){ setTimeout(function(){ window.print(); }, 400); };
</script>
</body>
</html>`;
}

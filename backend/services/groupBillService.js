const db = require('../mysqlClient');

const CLASS_LABEL_MAP = {
  'play group': 0, 'pg': 0, 'nursery': 0, 'nkg': 0, 'nk.g': 0, 'lkg': 0, 'l.k.g': 0, 'ukg': 0, 'u.k.g': 0,
  'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
  'eleven': 11, 'twelve': 12,
};

const ROMAN_CLASS_MAP = {
  'i': 1, 'ii': 2, 'iii': 3, 'iv': 4, 'v': 5, 'vi': 6, 'vii': 7, 'viii': 8, 'ix': 9, 'x': 10,
  'xi': 11, 'xii': 12,
};

function normalizeClassName(value) {
  if (!value) return '';
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/\b(class|grade|std|standard)\b/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getClassIndex(name) {
  const normalized = normalizeClassName(name);
  if (!normalized) return 99;
  if (CLASS_LABEL_MAP.hasOwnProperty(normalized)) return CLASS_LABEL_MAP[normalized];
  if (ROMAN_CLASS_MAP.hasOwnProperty(normalized)) return ROMAN_CLASS_MAP[normalized];
  const numeric = Number(normalized);
  if (!Number.isNaN(numeric)) return 10 + numeric;
  const words = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12,
  };
  if (words.hasOwnProperty(normalized)) return words[normalized];
  const digits = normalized.match(/\d+/);
  if (digits) return 10 + Number(digits[0]);
  return 99;
}

function getFullName(student) {
  return [student?.first_name, student?.middle_name, student?.last_name].filter(Boolean).join(' ').trim();
}

function selectElderMember(members) {
  const sorted = [...members].sort((a, b) => {
    const aIndex = getClassIndex(a.class_name);
    const bIndex = getClassIndex(b.class_name);
    if (aIndex !== bIndex) return bIndex - aIndex;
    return getFullName(a).localeCompare(getFullName(b));
  });
  return sorted[0];
}

async function collectFamilyStudentIds(rootStudentIds, queryRunner = db) {
  const seen = new Set(rootStudentIds.map(id => Number(id)).filter(Boolean));
  const edges = [];
  let frontier = [...seen];

  while (frontier.length > 0) {
    const [rows] = await queryRunner.query(
      `SELECT student_id, sibling_student_id
       FROM student_siblings
       WHERE student_id IN (?) OR sibling_student_id IN (?)`,
      [frontier, frontier]
    );

    const next = [];
    rows.forEach(r => {
      const a = Number(r.student_id);
      const b = Number(r.sibling_student_id);
      if (!a || !b) return;
      edges.push({ a, b });
      if (!seen.has(a)) { seen.add(a); next.push(a); }
      if (!seen.has(b)) { seen.add(b); next.push(b); }
    });

    frontier = next;
  }

  return { ids: Array.from(seen), edges };
}

function buildFamilyGroups(studentIds, edges) {
  const graph = new Map();
  studentIds.forEach(id => graph.set(id, new Set()));
  edges.forEach(({ a, b }) => {
    if (graph.has(a) && graph.has(b)) {
      graph.get(a).add(b);
      graph.get(b).add(a);
    }
  });

  const visited = new Set();
  const families = [];

  studentIds.forEach((id) => {
    if (visited.has(id)) return;
    const stack = [id];
    const family = [];
    while (stack.length > 0) {
      const current = stack.pop();
      if (visited.has(current)) continue;
      visited.add(current);
      family.push(current);
      graph.get(current)?.forEach(neighbor => {
        if (!visited.has(neighbor)) stack.push(neighbor);
      });
    }
    families.push(family);
  });

  return families;
}

function filterRelevantGroupBillRows(groupBillRows = [], selectedStudentIds = []) {
  const selected = new Set((selectedStudentIds || []).map(id => Number(id)).filter(Boolean));
  if (selected.size === 0) return [];

  return (groupBillRows || []).filter(row => {
    if (!row?.group_member_ids) return false;
    let memberIds = [];
    try {
      memberIds = JSON.parse(row.group_member_ids);
    } catch (err) {
      return false;
    }
    const numericMembers = (memberIds || []).map(id => Number(id)).filter(Boolean);
    return numericMembers.some(memberId => selected.has(memberId));
  });
}

function buildGroupwiseBillPayload(bills, familyGroups = []) {
  if (!Array.isArray(bills) || bills.length === 0) return [];
  if (!Array.isArray(familyGroups) || familyGroups.length === 0) return bills;

  const billsByStudentId = new Map();
  bills.forEach(bill => {
    const studentId = Number(bill?.student?.id ?? bill?.student_id);
    if (studentId) billsByStudentId.set(studentId, bill);
  });

  const grouped = [];
  familyGroups.forEach((familyGroup) => {
    const memberIds = (familyGroup || [])
      .map(id => Number(id))
      .filter(Boolean);
    if (memberIds.length === 0) return;

    const familyBills = memberIds
      .map(id => billsByStudentId.get(id))
      .filter(Boolean);
    if (familyBills.length === 0) return;

    const elderBill = familyBills[0];
    const itemMap = new Map();
    const groupMemberNames = familyBills
      .map(bill => bill?.student?.name)
      .filter(Boolean);

    let previousBalance = 0;
    let currentFee = 0;
    let discountAmount = 0;
    let fineAmount = 0;
    let netPayable = 0;

    familyBills.forEach(bill => {
      previousBalance += Number(bill.previous_balance || 0);
      currentFee += Number(bill.current_fee || 0);
      discountAmount += Number(bill.discount_amount || 0);
      fineAmount += Number(bill.fine_amount || 0);
      netPayable += Number(bill.net_payable || 0);

      (bill.items || []).forEach(item => {
        const name = item.name || item.fee_head_name || 'Unnamed Item';
        const amount = Number(item.amount || 0);
        const existing = itemMap.get(name);
        if (existing) {
          existing.amount += amount;
        } else {
          itemMap.set(name, { name, amount });
        }
      });
    });

    grouped.push({
      ...elderBill,
      group_wise: true,
      group_member_ids: memberIds,
      group_member_count: memberIds.length,
      group_member_names: groupMemberNames,
      previous_balance: previousBalance,
      current_fee: currentFee,
      discount_amount: discountAmount,
      fine_amount: fineAmount,
      net_payable: netPayable,
      items: Array.from(itemMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    });
  });

  return grouped;
}

module.exports = {
  getFullName,
  selectElderMember,
  collectFamilyStudentIds,
  buildFamilyGroups,
  filterRelevantGroupBillRows,
  buildGroupwiseBillPayload,
};

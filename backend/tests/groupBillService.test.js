const { filterRelevantGroupBillRows } = require('../services/groupBillService');

jest.mock('../mysqlClient', () => ({
  __esModule: true,
  default: {
    query: jest.fn(),
  },
}));

test('returns only group bill rows that belong to the selected family', () => {
  const rows = [
    { elder_student_id: 10, bill_id: 100, group_member_ids: JSON.stringify([11, 12]) },
    { elder_student_id: 20, bill_id: 200, group_member_ids: JSON.stringify([21, 22]) },
    { elder_student_id: 30, bill_id: 300, group_member_ids: JSON.stringify([31, 32]) },
  ];

  expect(filterRelevantGroupBillRows(rows, [11, 13])).toEqual([rows[0]]);
  expect(filterRelevantGroupBillRows(rows, [21])).toEqual([rows[1]]);
  expect(filterRelevantGroupBillRows(rows, [99])).toEqual([]);
});

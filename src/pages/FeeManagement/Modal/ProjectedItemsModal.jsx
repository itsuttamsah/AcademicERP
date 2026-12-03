import React from 'react';
import './ProjectedItemsModal.css';
import Button from '../../../components/ui/Button';

// ── ProjectedItemsModal ────────────────────────────────────────────────────────
// Shows fee items projected for unbilled months so the user can choose which
// to include in the current payment.
//
// In FAMILY MODE (`byMember` prop is a non-empty array), the modal renders
// each family member as a collapsible section, with their own month → items
// breakdown beneath. All items share a single "Add to Payment" action.
// ──────────────────────────────────────────────────────────────────────────────

const ProjectedItemsModal = ({
  modalItemsByMonth,       // flat: [{ month, month_name, isFuture, items:[{key,item_name,amount,checked}] }]
  modalCheckedTotal,
  toggleModalItem,
  handleCancelItemsModal,
  handleConfirmItemsModal,
  byMember = [],           // family mode: [{ studentId, name, class_name, section_name, itemsByMonth }]
  toggleMemberItem,        // family mode toggle: (studentId, month, itemName) => void
  memberCheckedTotal = 0,  // family mode total
}) => {
  const isFamilyMode = byMember && byMember.length > 0;

  return (
    <div className="projected-items-modal-backdrop" onClick={handleCancelItemsModal}>
      <div className="projected-items-modal-content" onClick={e => e.stopPropagation()}>
        <button className="projected-items-modal-close" onClick={handleCancelItemsModal} title="Close">&times;</button>
        <h3 className="fee-info-modal-title">Select Fee Items to Collect</h3>
        <p className="projected-items-modal-subtitle">
          Bills haven't been generated yet for the month(s) below. Uncheck any item you don't want to
          collect now — it will remain pending and be added automatically once that month's bill is generated.
        </p>

        <div className="projected-items-modal-body">
          {isFamilyMode ? (
            // ── FAMILY MODE: grouped per member ──────────────────────────────
            byMember.map(member => (
              <div key={member.studentId} style={{ marginBottom: '18px', border: '1px solid #e2e8f0', borderRadius: '6px', overflow: 'hidden' }}>
                {/* Member header */}
                <div style={{
                  background: '#f0f9ff', padding: '8px 14px', fontWeight: 700,
                  fontSize: '13px', color: '#0f4c81', borderBottom: '1px solid #e2e8f0',
                  display: 'flex', gap: '10px', alignItems: 'center'
                }}>
                  <span>{member.name}</span>
                  {member.class_name && (
                    <span style={{ fontWeight: 400, color: '#475569', fontSize: '12px' }}>
                      {member.class_name}{member.section_name ? `-${member.section_name}` : ''}
                    </span>
                  )}
                </div>

                {/* Per-month items for this member */}
                {member.itemsByMonth.map(monthGroup => (
                  <div className="projected-month-group" key={`${member.studentId}-${monthGroup.month}`}>
                    <div className="projected-month-heading">
                      {monthGroup.month_name}
                      {monthGroup.isFuture && <span className="projected-badge advance-badge">advance</span>}
                    </div>
                    {monthGroup.items.map(item => {
                      const itemKey = `${member.studentId}__${monthGroup.month}__${item.item_name}`;
                      return (
                        <label className="projected-item-row" key={itemKey}>
                          <input
                            type="checkbox"
                            checked={item.checked !== false}
                            onChange={() => toggleMemberItem && toggleMemberItem(member.studentId, monthGroup.month, item.item_name)}
                          />
                          <span className="projected-item-name">{item.item_name}</span>
                          <span className="projected-item-amount">
                            {Number(item.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ))}
              </div>
            ))
          ) : (
            // ── INDIVIDUAL MODE: flat month groups ────────────────────────────
            modalItemsByMonth.map(group => (
              <div className="projected-month-group" key={group.month}>
                <div className="projected-month-heading">
                  {group.month_name}
                  {group.isFuture && <span className="projected-badge advance-badge">advance</span>}
                </div>
                {group.items.map(it => (
                  <label className="projected-item-row" key={it.key}>
                    <input type="checkbox" checked={it.checked} onChange={() => toggleModalItem(it.key)} />
                    <span className="projected-item-name">{it.item_name}</span>
                    <span className="projected-item-amount">
                      {Number(it.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </label>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="projected-items-modal-footer">
          <span className="projected-items-total-label">Selected Total:</span>
          <span className="projected-items-total-val">
            {(isFamilyMode ? memberCheckedTotal : modalCheckedTotal)
              .toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <div className="projected-items-modal-actions">
            <Button variant="outline" onClick={handleCancelItemsModal}>Cancel</Button>
            <button className="btn-teal-save" onClick={handleConfirmItemsModal}>Add to Payment</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectedItemsModal;

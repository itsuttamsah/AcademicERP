import React, { useState } from 'react';
import './FamilyFee.css';

const CollectPaymentTab = () => {
  const [parentName, setParentName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [familyId, setFamilyId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [amount, setAmount] = useState('');
  const [remarks, setRemarks] = useState('');

  const children = [
    { id: 'C-001', name: 'Aarav Sharma', classSection: '7-A', due: 18500 },
    { id: 'C-002', name: 'Mira Sharma', classSection: '4-B', due: 9600 },
  ];

  const totalDue = children.reduce((sum, child) => sum + child.due, 0);

  return (
    <div className="family-fee-page">
      <div className="family-fee-header">
        <h2>Collect Family Fee</h2>
        <p>Start a single family payment for multiple linked children.</p>
      </div>

      <div className="family-fee-tab-panel">
        <div className="family-fee-collect-grid">
          <div className="family-fee-form-panel">
            <div className="family-fee-form-field">
              <label>Family / Parent Name</label>
              <input value={parentName} onChange={e => setParentName(e.target.value)} placeholder="Enter parent or guardian name" />
            </div>
            <div className="family-fee-form-field">
              <label>Contact Number</label>
              <input value={contactNumber} onChange={e => setContactNumber(e.target.value)} placeholder="Enter mobile or phone number" />
            </div>
            <div className="family-fee-form-field">
              <label>Family ID</label>
              <input value={familyId} onChange={e => setFamilyId(e.target.value)} placeholder="Optional family identifier" />
            </div>
            <div className="family-fee-form-field">
              <label>Payment Method</label>
              <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                <option>Cash</option>
                <option>Bank Cheque</option>
                <option>Online / Mobile Banking</option>
                <option>Card</option>
              </select>
            </div>
            <div className="family-fee-form-field">
              <label>Amount Received</label>
              <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Enter paid amount" />
            </div>
            <div className="family-fee-form-field">
              <label>Remarks</label>
              <textarea value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Optional notes or receipt remarks" />
            </div>
            <div className="family-fee-action-row">
              <button className="family-fee-btn family-fee-btn-primary">Save Payment</button>
              <button className="family-fee-btn family-fee-btn-secondary">Reset Form</button>
            </div>
          </div>

          <div className="family-fee-summary-panel">
            <div className="family-fee-summary-card">
              <h3>Family Children</h3>
              <div className="family-fee-children-title">Current linked children</div>
              <ul className="family-fee-children-list">
                {children.map(child => (
                  <li key={child.id} className="family-fee-child-item">
                    <div className="family-fee-child-meta">
                      <strong>{child.name}</strong>
                      <span>{child.classSection}</span>
                      <span>{child.id}</span>
                    </div>
                    <div>
                      <strong>Due</strong>
                      <p style={{ margin: 0, textAlign: 'right' }}>Rs. {child.due.toLocaleString()}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="family-fee-summary-card">
              <h3>Family Total Due</h3>
              <p>Rs. {totalDue.toLocaleString()}</p>
            </div>

            <div className="family-fee-summary-card">
              <h3>Quick Notes</h3>
              <p>Use this screen to collect a combined payment for all children linked under one guardian. Receipt allocation and family reports can be built from this flow.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CollectPaymentTab;

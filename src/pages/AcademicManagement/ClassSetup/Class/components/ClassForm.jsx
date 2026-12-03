import React from "react";
import ClassSetupTabs from "../../ClassSetupTabs";
import SearchableSelect from "@/components/SearchableSelect";
import Button from "@/components/ui/Button";
import { BS_MONTH_NAMES as MONTHS } from "@/utils/bsDateUtils";

/**
 * ClassForm component for creating and editing Academic Classes.
 */
const ClassForm = ({
  form,
  setForm,
  editIndex,
  onSave,
  onCancel,
  onReset,
  academicYears = [],
  boards = [],
}) => {
  return (
    <div className="module-container">
      <ClassSetupTabs />
      <div className="form-section">
        <form onSubmit={onSave}>
          <div className="form-row" style={{ gap: "15px", marginBottom: "15px" }}>
            <div className="form-group" style={{ flex: "1" }}>
              <label>
                Name<span className="req">*</span>
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ flex: "2" }}>
              <label>Description</label>
              <textarea
                value={form.description}
                rows="1"
                style={{ minHeight: "34px", resize: "vertical" }}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ flex: "1" }}>
              <label>Order No.</label>
              <input
                type="number"
                value={form.orderNo}
                onChange={(e) => setForm({ ...form, orderNo: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ flex: "1.5" }}>
              <label
                style={{
                  fontSize: "12px",
                  fontWeight: "500",
                  color: "#475569",
                  marginBottom: "4px",
                  display: "block",
                }}
              >
                Running AcademicYear
              </label>
              <SearchableSelect
                value={form.academic_year_id}
                options={academicYears.map((y) => ({
                  value: y.id,
                  label: y.year_name,
                }))}
                placeholder="Select Academic Year"
                hideSearch={true}
                onChange={(val) => {
                  const selectedYear = academicYears.find(
                    (y) => String(y.id) === String(val)
                  );
                  if (selectedYear) {
                    setForm({
                      ...form,
                      academic_year_id: val,
                      start_month: selectedYear.start_month || form.start_month,
                      end_month: selectedYear.end_month || form.end_month,
                    });
                  } else {
                    setForm({ ...form, academic_year_id: val });
                  }
                }}
              />
            </div>
          </div>

          <div
            className="form-row"
            style={{
              gap: "15px",
              marginBottom: "15px",
              alignItems: "flex-start",
            }}
          >
            <div className="form-group" style={{ flex: "1" }}>
              <label
                style={{
                  fontSize: "12px",
                  fontWeight: "500",
                  color: "#475569",
                  marginBottom: "4px",
                  display: "block",
                }}
              >
                Start Month
              </label>
              <SearchableSelect
                value={form.start_month}
                options={MONTHS}
                placeholder="Select month"
                onChange={(val) => setForm({ ...form, start_month: val })}
              />
            </div>
            <div className="form-group" style={{ flex: "1" }}>
              <label
                style={{
                  fontSize: "12px",
                  fontWeight: "500",
                  color: "#475569",
                  marginBottom: "4px",
                  display: "block",
                }}
              >
                End Month
              </label>
              <SearchableSelect
                value={form.end_month}
                options={MONTHS}
                placeholder="Select month"
                onChange={(val) => setForm({ ...form, end_month: val })}
              />
            </div>
            <div className="form-group" style={{ flex: "0.2" }}></div>
            <div
              className="form-group"
              style={{ flex: "1.3", paddingTop: "20px" }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    cursor: "pointer",
                    margin: 0,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={form.is_passout}
                    style={{ width: "16px", height: "16px" }}
                    onChange={(e) =>
                      setForm({ ...form, is_passout: e.target.checked })
                    }
                  />
                  <span style={{ fontSize: "13px", color: "#1f2937" }}>
                    Is PassOut
                  </span>
                </label>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    cursor: "pointer",
                    margin: 0,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={form.active_fee_mapping}
                    style={{ width: "16px", height: "16px" }}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        active_fee_mapping: e.target.checked,
                      })
                    }
                  />
                  <span style={{ fontSize: "13px", color: "#1f2937" }}>
                    Active FeeMapping Month
                  </span>
                </label>
              </div>
            </div>
            <div className="form-group" style={{ flex: "1" }}></div>
          </div>

          <div
            className="form-row"
            style={{ gap: "15px", alignItems: "flex-start" }}
          >
            <div className="form-group" style={{ flex: "1" }}>
              <label
                style={{
                  fontSize: "12px",
                  fontWeight: "500",
                  color: "#475569",
                  marginBottom: "4px",
                  display: "block",
                }}
              >
                Board
              </label>
              <SearchableSelect
                value={form.board_id}
                options={boards.map((b) => ({
                  value: b.id,
                  label: b.board_name,
                }))}
                placeholder="Select Board"
                onChange={(val) => setForm({ ...form, board_id: val })}
              />
            </div>
            <div className="form-group" style={{ flex: "0.2" }}></div>
            <div
              className="form-group"
              style={{ flex: "1.3", paddingTop: "10px" }}
            >
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  cursor: "pointer",
                  margin: 0,
                }}
              >
                <input
                  type="checkbox"
                  checked={form.isRunning}
                  style={{ width: "18px", height: "18px" }}
                  onChange={(e) =>
                    setForm({ ...form, isRunning: e.target.checked })
                  }
                />
                <span
                  style={{
                    fontSize: "13px",
                    fontWeight: "bold",
                    color: "#111",
                  }}
                >
                  IsActive
                </span>
              </label>
            </div>
            <div className="form-group" style={{ flex: "2.5" }}></div>
          </div>

          <div className="form-btn-row">
            <button
              type="button"
              className="btn btn-success"
              onClick={onCancel}
            >
              Back To List
            </button>
            <Button
              type="button"
              variant="outline"
              onClick={onReset}
            >
              Reset
            </Button>
            <Button type="submit" variant="primary">
              {editIndex !== null ? "Update" : "Save"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ClassForm;

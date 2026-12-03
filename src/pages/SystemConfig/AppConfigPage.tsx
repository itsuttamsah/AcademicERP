import React, { useState } from 'react';
import API_URL from '../../config/api.js';
import usePageRefresh from '../../hooks/usePageRefresh';
import DataTable from '../../components/DataTable';
import AlertModal from '../../components/AlertModal';
import { Search } from 'lucide-react';
import './AppConfigPage.css';
import Button from '../../components/ui/Button';

interface Feature {
  key: string;
  label: string;
  group: string;
  teacher_default: boolean;
  coordinator_default: boolean;
  accountant_default: boolean;
  mobile_enabled?: boolean;
  platform_supported?: boolean;
}

interface RoleConfig {
  teacher: Record<string, boolean>;
  coordinator: Record<string, boolean>;
  hod: Record<string, boolean>;
  accountant: Record<string, boolean>;
}

interface PlatformConfig {
  web: RoleConfig;
  mobile: RoleConfig;
}

type Platform = keyof PlatformConfig;

type ConfigRole = keyof RoleConfig;

const ROLE_COLUMNS: { key: ConfigRole; label: string }[] = [
  { key: 'teacher', label: 'Teacher' },
  { key: 'coordinator', label: 'Coordinator' },
  { key: 'hod', label: 'HOD' },
  { key: 'accountant', label: 'Accountant' },
];

const EXAMINATION_DASHBOARD_FEATURE: Feature = {
  key: 'exam_dashboard',
  label: 'Examination Dashboard',
  group: 'Examination',
  teacher_default: true,
  coordinator_default: true,
  accountant_default: false,
};

const FeatureSwitch = ({ checked, disabled = false, onChange }: { checked: boolean; disabled?: boolean; onChange: () => void }) => (
  <button
    type="button"
    className={`employee-config-switch${checked ? ' is-on' : ''}`}
    aria-label={checked ? 'Disable feature' : 'Enable feature'}
    aria-pressed={checked}
    disabled={disabled}
    title={disabled ? 'Available on web only' : undefined}
    onClick={onChange}
  >
    <span />
  </button>
);

const EmployeeConfigPage: React.FC = () => {
  const [allFeatures, setAllFeatures] = useState<Feature[]>([]);
  const [featureCatalogs, setFeatureCatalogs] = useState<{ web: Feature[]; mobile: Feature[] }>({ web: [], mobile: [] });
  const [activePlatform, setActivePlatform] = useState<Platform>('web');
  const [roleConfig, setRoleConfig] = useState<PlatformConfig>({
    web: { teacher: {}, coordinator: {}, hod: {}, accountant: {} },
    mobile: { teacher: {}, coordinator: {}, hod: {}, accountant: {} },
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [alertModal, setAlertModal] = useState<{
    show: boolean; title: string; message: string; type: string;
    showCancel?: boolean; onConfirm?: () => void;
  }>({ show: false, title: '', message: '', type: 'success' });

  const closeAlert = () => setAlertModal(m => ({ ...m, show: false }));
  const openAlert = (title: string, message: string, type = 'success', opts?: { showCancel?: boolean; onConfirm?: () => void }) =>
    setAlertModal({ show: true, title, message, type, ...opts });

  const token = localStorage.getItem('erp_token');
  const headers = token ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } : { 'Content-Type': 'application/json' };



  const fetchAllConfigs = async () => {
    if (!token) {
      setAllFeatures([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const roleConfigs = await Promise.all(ROLE_COLUMNS.map(async role => {
        const [webRes, mobileRes] = await Promise.all([
          fetch(`${API_URL}/api/app-config/${role.key}?platform=web`, { headers }),
          fetch(`${API_URL}/api/app-config/${role.key}?platform=mobile`, { headers }),
        ]);
        if (!webRes.ok || !mobileRes.ok) throw new Error(`Failed to load ${role.label} configuration`);
        return { role: role.key, web: await webRes.json(), mobile: await mobileRes.json() };
      }));

      if (roleConfigs.length) {
        const web: RoleConfig = { teacher: {}, coordinator: {}, hod: {}, accountant: {} };
        const mobile: RoleConfig = { teacher: {}, coordinator: {}, hod: {}, accountant: {} };
        roleConfigs.forEach(({ role, web: webData, mobile: mobileData }) => {
          (webData.features || []).forEach((f: any) => {
            web[role][f.key] = f.web_enabled ?? f.is_enabled;
          });
          (mobileData.features || []).forEach((f: any) => {
            mobile[role][f.key] = f.mobile_enabled ?? f.is_enabled;
          });
        });

        setRoleConfig({ web, mobile });
        const coordinatorConfig = roleConfigs.find(config => config.role === 'coordinator');
        const catalogs = {
          web: coordinatorConfig?.web.features || [],
          mobile: coordinatorConfig?.mobile.features || [],
        };
        const ensureDashboardFeature = (features: Feature[]) => (
          features.some(feature => feature.key === EXAMINATION_DASHBOARD_FEATURE.key)
            ? features
            : [...features, EXAMINATION_DASHBOARD_FEATURE]
        );
        catalogs.web = ensureDashboardFeature(catalogs.web);
        catalogs.mobile = ensureDashboardFeature(catalogs.mobile);
        setFeatureCatalogs(catalogs);
        setAllFeatures(catalogs[activePlatform]);
      }
    } finally {
      setLoading(false);
    }
  };

  usePageRefresh(fetchAllConfigs, []);

  React.useEffect(() => {
    setAllFeatures(featureCatalogs[activePlatform]);
  }, [activePlatform, featureCatalogs]);

  const toggle = (platform: Platform, role: ConfigRole, featureKey: string) => {
    setRoleConfig((prev) => ({
      ...prev,
      [platform]: {
        ...prev[platform],
        [role]: {
          ...prev[platform][role],
          [featureKey]: !prev[platform][role][featureKey],
        },
      },
    }));
  };

  const doSave = async () => {
    if (!token) {
      openAlert('Sign In Required', 'Please sign in before saving app configuration.', 'error');
      return;
    }
    setSaving(true);
    try {
      const allCatalogFeatures = Array.from(
        new Map([...featureCatalogs.web, ...featureCatalogs.mobile].map(f => [f.key, f])).values()
      );
      await Promise.all(ROLE_COLUMNS.map(role =>
        fetch(`${API_URL}/api/app-config/${role.key}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            features: allCatalogFeatures.map(feature => {
              const webFeature = featureCatalogs.web.find(item => item.key === feature.key);
              const mobileFeature = featureCatalogs.mobile.find(item => item.key === feature.key);
              return {
                key: feature.key,
                web_enabled: roleConfig.web[role.key][feature.key] ?? Boolean(webFeature?.[`${role.key}_default` as keyof Feature]),
                mobile_enabled: roleConfig.mobile[role.key][feature.key] ?? Boolean(mobileFeature?.[`${role.key}_default` as keyof Feature]),
              };
            }),
          }),
        })
      ));
      openAlert('Saved', 'Configuration saved successfully for all roles.', 'success');
    } catch {
      openAlert('Save Failed', 'Failed to save configuration. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = () => {
    openAlert(
      'Save Configuration',
      'Are you sure you want to save the current feature configuration for all roles?',
      'info',
      { showCancel: true, onConfirm: doSave }
    );
  };

  const handleReset = () => {
    openAlert(
      'Reset Configuration',
      'This will discard all unsaved changes and reload the saved configuration. Continue?',
      'danger',
      { showCancel: true, onConfirm: fetchAllConfigs }
    );
  };

  // Group features by group name (filtered by search)
  const q = searchQuery.trim().toLowerCase();
  const filteredFeatures = q
    ? allFeatures.filter(f => f.label.toLowerCase().includes(q) || f.group.toLowerCase().includes(q))
    : allFeatures;

  const grouped = filteredFeatures.reduce((acc: Record<string, Feature[]>, f) => {
    if (!acc[f.group]) acc[f.group] = [];
    acc[f.group].push(f);
    return acc;
  }, {});

  const tableRows = Object.entries(grouped).flatMap(([groupName, groupFeatures], groupIdx) => [
    { key: `parent-${groupName}`, label: groupName, group: groupName, type: 'Parent', isParent: true, order: String(groupIdx + 1) },
    ...groupFeatures.map((feature, featureIdx) => ({
      ...feature,
      type: 'Child',
      isParent: false,
      order: `${groupIdx + 1}.${featureIdx + 1}`,
    })),
  ]);

  const columns = [
    {
      key: 'label',
      label: 'Modules',
      render: (row: any) => <span className={row.isParent ? 'employee-config-parent' : 'employee-config-child'}>{row.label}</span>,
    },
    { key: 'type', label: 'Type', align: 'center', width: 150 },
    ...ROLE_COLUMNS.map(role => ({
      key: role.key,
      label: role.label,
      align: 'center' as const,
      width: 125,
      render: (row: any) => {
        const feature = row.isParent ? null : row as Feature;
        const config = roleConfig[activePlatform][role.key];
        const checked = row.isParent
          ? (grouped[row.group] || []).some(item => config[item.key] ?? Boolean(item[`${role.key}_default` as keyof Feature]))
          : config[feature.key] ?? Boolean(feature[`${role.key}_default` as keyof Feature]);
        const unsupported = activePlatform === 'mobile' && feature && feature.platform_supported === false;
        return <FeatureSwitch checked={unsupported ? false : checked} disabled={unsupported} onChange={() => row.isParent
          ? (grouped[row.group] || []).forEach(item => toggle(activePlatform, role.key, item.key))
          : toggle(activePlatform, role.key, feature.key)} />;
      },
    })),
  ];

  return (
    <div className="module-container">
      {/* Compact toolbar: platform toggle left, search right */}
      <div className="employee-config-toolbar">
        <div className="employee-config-platforms" role="group" aria-label="Configuration platform">
          {(['web', 'mobile'] as Platform[]).map(platform => (
            <button
              key={platform}
              type="button"
              className={`employee-config-platform${activePlatform === platform ? ' is-active' : ''}`}
              onClick={() => setActivePlatform(platform)}
            >
              {platform === 'web' ? 'Web' : 'Mobile'}
            </button>
          ))}
        </div>
        {/* Standard tbl-search — same component used across the portal */}
        <div className="tbl-search">
          <input
            id="employee-config-search"
            type="text"
            placeholder="Search"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            aria-label="Search features"
          />
          <div className="tbl-search-icon">
            <Search size={16} />
          </div>
        </div>
      </div>

      {/* Content */}
      <div style={{ padding: '0.75rem 20px 1.5rem' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>
            Loading configuration...
          </div>
        ) : allFeatures.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>
            No features available
          </div>
        ) : tableRows.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>
            No features match &ldquo;{searchQuery}&rdquo;
          </div>
        ) : (
          <div className="employee-config-table">
            <DataTable columns={columns} rows={tableRows} showActions={false} showFooter={false} stickyHeader stickyTop={0} />
          </div>
        )}
      </div>

      <div className="employee-config-actions">
        <Button variant="outline" onClick={handleReset} disabled={loading || saving}>Reset</Button>
        <Button variant="primary" onClick={handleSave} disabled={saving || loading}>
          {saving ? 'Saving...' : 'Save'}
        </Button>
      </div>

      {/* AlertModal — used for save confirmation, reset confirmation, and result feedback */}
      <AlertModal
        show={alertModal.show}
        title={alertModal.title}
        message={alertModal.message}
        type={alertModal.type}
        showCancel={alertModal.showCancel}
        confirmText={alertModal.showCancel ? 'Yes, proceed' : 'Okay'}
        cancelText="Cancel"
        onConfirm={alertModal.onConfirm}
        onClose={closeAlert}
      />
    </div>
  );
};

export default EmployeeConfigPage;
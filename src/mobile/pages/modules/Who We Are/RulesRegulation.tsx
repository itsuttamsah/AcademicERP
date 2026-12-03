import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, BookOpen, AlertCircle } from 'lucide-react';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../../teacher/context/TeacherContext';
import { MobilePageHeader, RichText } from '../../../components';

interface PageInfo {
  title: string;
  hero_image: string | null;
}

interface RuleItem {
  id: number;
  category: string;
  rule_description: string;
  order_no: number;
}

const RulesRegulation: React.FC = () => {
  const { token } = useTeacher();
  const [pageInfo, setPageInfo] = useState<PageInfo>({ title: 'Rules & Regulations', hero_image: null });
  const [rules, setRules] = useState<RuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setLoading(true);
    // Fetch Page Title and Hero Image
    const fetchPageInfo = fetch(`${API_URL}/api/website/pages/rules`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) {
          setPageInfo({
            title: json.title || 'Rules & Regulations',
            hero_image: json.hero_image || null,
          });
        }
      })
      .catch((err) => console.error('Error fetching rules page info:', err));

    // Fetch Rules list
    const fetchRulesList = fetch(`${API_URL}/api/website/pages/rules-list`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        const sorted = (Array.isArray(data) ? data : []).sort((a, b) => a.order_no - b.order_no);
        setRules(sorted);
        
        // Auto-expand the first rule category by default
        if (sorted.length > 0) {
          setExpandedIds({ [sorted[0].id]: true });
        }
      })
      .catch((err) => console.error('Error fetching rules list:', err));

    Promise.all([fetchPageInfo, fetchRulesList]).finally(() => setLoading(false));
  }, [token]);

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const renderHeroBanner = () => {
    if (pageInfo.hero_image) {
      return (
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '160px',
            overflow: 'hidden',
            borderRadius: '16px',
            marginBottom: '20px',
            boxShadow: '0 4px 12px rgba(15, 23, 42, 0.1)',
          }}
        >
          <img
            src={`${API_URL}${pageInfo.hero_image}`}
            alt={pageInfo.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'linear-gradient(to top, rgba(15, 23, 42, 0.8) 0%, rgba(15, 23, 42, 0.2) 60%, rgba(15, 23, 42, 0) 100%)',
              display: 'flex',
              alignItems: 'flex-end',
              padding: '16px',
            }}
          >
            <h2 style={{ color: '#ffffff', margin: 0, fontSize: '18px', fontWeight: 800 }}>
              {pageInfo.title}
            </h2>
          </div>
        </div>
      );
    }

    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '140px',
          borderRadius: '16px',
          marginBottom: '20px',
          background: 'linear-gradient(135deg, #0e9baf 0%, #1387ad 100%)',
          boxShadow: '0 4px 12px rgba(14, 155, 175, 0.15)',
          display: 'flex',
          alignItems: 'flex-end',
          padding: '16px',
          overflow: 'hidden',
        }}
      >
        <div style={{ position: 'absolute', top: '-20px', right: '-20px', width: '100px', height: '100px', borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
        <div style={{ position: 'absolute', bottom: '-30px', right: '40px', width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }} />
        
        <h2 style={{ color: '#ffffff', margin: 0, fontSize: '18px', fontWeight: 800, position: 'relative', zIndex: 1 }}>
          {pageInfo.title}
        </h2>
      </div>
    );
  };

  return (
    <div className="mob-dash" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: '#f8fafc' }}>
      <MobilePageHeader title="Rules & Regulation" />

      <div style={{ flex: 1, padding: '16px', overflowY: 'auto' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
            <p style={{ color: '#64748b', fontSize: '14px' }}>Loading regulations...</p>
          </div>
        ) : (
          <div>
            {/* Page Banner Header */}
            {renderHeroBanner()}

            {/* Rules Sections */}
            {rules.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                <AlertCircle size={32} color="#94a3b8" style={{ marginBottom: '12px' }} />
                <p style={{ margin: 0, fontSize: '14px' }}>No rules setup at the moment.</p>
              </div>
            ) : (
              rules.map((rule) => {
                const isExpanded = !!expandedIds[rule.id];
                return (
                  <div
                    key={rule.id}
                    style={{
                      background: '#ffffff',
                      borderRadius: '14px',
                      marginBottom: '12px',
                      boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
                      border: '1px solid #f1f5f9',
                      overflow: 'hidden',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    {/* Category Header */}
                    <button
                      onClick={() => toggleExpand(rule.id)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '16px',
                        background: isExpanded ? '#f8fafc' : '#ffffff',
                        border: 'none',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'background 0.2s',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '32px',
                            height: '32px',
                            borderRadius: '8px',
                            background: isExpanded ? '#e0f2fe' : '#f1f5f9',
                            color: isExpanded ? '#0369a1' : '#64748b',
                          }}
                        >
                          <BookOpen size={16} />
                        </div>
                        <span
                          style={{
                            fontSize: '14px',
                            fontWeight: '700',
                            color: isExpanded ? '#0f172a' : '#334155',
                            textTransform: 'uppercase',
                            letterSpacing: '0.3px',
                          }}
                        >
                          {rule.category}
                        </span>
                      </div>
                      {isExpanded ? (
                        <ChevronUp size={18} color="#64748b" />
                      ) : (
                        <ChevronDown size={18} color="#64748b" />
                      )}
                    </button>

                    {/* Category Rules Description */}
                    {isExpanded && (
                      <div
                        style={{
                          padding: '16px',
                          borderTop: '1px solid #f1f5f9',
                          background: '#ffffff',
                          fontSize: '14.5px',
                        }}
                      >
                        <RichText html={rule.rule_description} className="rule-description-richtext" />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default RulesRegulation;

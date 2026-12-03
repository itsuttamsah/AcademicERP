import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Globe,
  Info,
  GraduationCap,
  Bell,
  Image,
  Trophy,
  Settings,
  BookOpen,
  FileText,
  Award,
  Users,
  MessageSquare,
  HeartHandshake,
  Mail,
  ShieldCheck,
  CheckCircle,
} from "lucide-react";

// Core Info Imports
import AboutUsSetup from "./CoreInfo/AboutUsSetup";
import VisionSetup from "./CoreInfo/VisionSetup";
import MessageSetup from "./CoreInfo/MessageSetup";
import TeamSetup from "./CoreInfo/TeamSetup";
import CommitteeSetup from "./CoreInfo/CommitteeSetup";
import GrievanceSetup from "./CoreInfo/GrievanceSetup";

// Academic Imports
import AcademicProgramSetup from "./Academic/AcademicProgramSetup";
import FacilitiesSetup from "./Academic/FacilitiesSetup";
import AdmissionSetup from "./Academic/AdmissionSetup";
import RulesSetup from "./Academic/RulesSetup";
import SyllabusSetup from "./Academic/SyllabusSetup";

// Engagement Imports
import NoticeSetup from "./Engagement/NoticeSetup";
import NewsSetup from "./Engagement/NewsSetup";
import WishesSetup from "./Engagement/WishesSetup";
import FeedbackInbox from "./Engagement/FeedbackInbox";

// Media Imports
import SliderSetup from "./Media/SliderSetup";
import BannerSetup from "./Media/BannerSetup";
import AlbumSetup from "./Media/AlbumSetup";
import VideoSetup from "./Media/VideoSetup";

// Achievements Imports
import MeritAchieversSetup from "./Achievements/MeritAchieversSetup";
import OurAchievementSetup from "./Achievements/OurAchievementSetup";
import ProudAlumniSetup from "./Achievements/ProudAlumniSetup";
import DownloadsSetup from "./Achievements/DownloadsSetup";

// Setup Imports
import HeaderDetailsSetup from "./Setup/HeaderDetailsSetup";
import FooterSetup from "./Setup/FooterSetup";
import ThemeSetup from "./Setup/ThemeSetup";
import SocialMediaSetup from "./Setup/SocialMediaSetup";
import MenuSetup from "./Setup/MenuSetup";
import CategorySetup from "./Setup/CategorySetup";
import EmailSetup from "./Setup/EmailSetup";

const CATEGORIES = [
  {
    id: "core",
    label: "Core Info",
    icon: Info,
    subTabs: [
      { id: "about", label: "About Us", component: AboutUsSetup },
      { id: "vision", label: "Vision & Mission", component: VisionSetup },
      { id: "messages", label: "Management Messages", component: MessageSetup },
      { id: "team", label: "Faculty & Team", component: TeamSetup },
      {
        id: "committee",
        label: "Managing Committee",
        component: CommitteeSetup,
      },
      {
        id: "grievance",
        label: "Grievance Committee",
        component: GrievanceSetup,
      },
    ],
  },
  {
    id: "academic",
    label: "Academic Setup",
    icon: GraduationCap,
    subTabs: [
      {
        id: "programs",
        label: "Academic Programs",
        component: AcademicProgramSetup,
      },
      {
        id: "facilities",
        label: "Campus Facilities",
        component: FacilitiesSetup,
      },
      {
        id: "admission",
        label: "Admission Procedure",
        component: AdmissionSetup,
      },
      { id: "rules", label: "Rules & Regulations", component: RulesSetup },
      {
        id: "syllabus",
        label: "Syllabus & Book List",
        component: SyllabusSetup,
      },
    ],
  },
  {
    id: "engagement",
    label: "Engagement & Posts",
    icon: Bell,
    subTabs: [
      { id: "notices", label: "Notices Board", component: NoticeSetup },
      { id: "news", label: "News & Articles", component: NewsSetup },
      { id: "wishes", label: "Wishes & Quotes", component: WishesSetup },
      { id: "inbox", label: "Feedback Inbox", component: FeedbackInbox },
    ],
  },
  {
    id: "media",
    label: "Media & Banners",
    icon: Image,
    subTabs: [
      { id: "sliders", label: "Hero Sliders", component: SliderSetup },
      { id: "banners", label: "Promo Banners", component: BannerSetup },
      { id: "albums", label: "Photo Albums", component: AlbumSetup },
      { id: "videos", label: "Video Links", component: VideoSetup },
    ],
  },
  {
    id: "achievements",
    label: "Achievements",
    icon: Trophy,
    subTabs: [
      { id: "merit", label: "Merit Achievers", component: MeritAchieversSetup },
      { id: "our", label: "Our Achievements", component: OurAchievementSetup },
      { id: "alumni", label: "Proud Alumni", component: ProudAlumniSetup },
      {
        id: "downloads",
        label: "Downloads & Disclosures",
        component: DownloadsSetup,
      },
    ],
  },
  {
    id: "setup",
    label: "Setup",
    icon: Settings,
    subTabs: [
      { id: "header", label: "Header Details", component: HeaderDetailsSetup },
      { id: "menu", label: "Menu Configuration", component: MenuSetup },
      { id: "theme", label: "Theme Configuration", component: ThemeSetup },
      { id: "footer", label: "Footer Details", component: FooterSetup },
      { id: "category", label: "Category", component: CategorySetup },
      { id: "email", label: "Email Setup", component: EmailSetup },
      {
        id: "social",
        label: "Social Media Links",
        component: SocialMediaSetup,
      },
    ],
  },
];

const WebsiteManagementPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const catParam = searchParams.get("cat") || "engagement";
  const tabParam = searchParams.get("tab") || "notices";

  const [activeCategory, setActiveCategory] = useState(catParam);
  const [activeSubTab, setActiveSubTab] = useState(tabParam);

  useEffect(() => {
    if (catParam) setActiveCategory(catParam);
    if (tabParam) setActiveSubTab(tabParam);
  }, [catParam, tabParam]);

  const currentCategory =
    CATEGORIES.find((c) => c.id === activeCategory) || CATEGORIES[2];
  const currentSubTab =
    currentCategory.subTabs.find((s) => s.id === activeSubTab) ||
    currentCategory.subTabs[0];

  const handleCategoryChange = (catId) => {
    const cat = CATEGORIES.find((c) => c.id === catId);
    if (cat) {
      const defaultSub = cat.subTabs[0].id;
      setActiveCategory(catId);
      setActiveSubTab(defaultSub);
      setSearchParams({ cat: catId, tab: defaultSub });
    }
  };

  const handleSubTabChange = (subId) => {
    setActiveSubTab(subId);
    setSearchParams({ cat: activeCategory, tab: subId });
  };

  const ActiveComponent = currentSubTab ? currentSubTab.component : NoticeSetup;

  return (
    <div style={{ padding: "16px 20px 20px" }}>
      {/* Header Banner */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          marginBottom: "16px",
          paddingBottom: "14px",
          borderBottom: "1px solid var(--gray-border)",
        }}
      >
        <div
          style={{
            background: "var(--primary)",
            padding: "8px",
            borderRadius: "6px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Globe size={18} color="#fff" />
        </div>
        <div>
          <h2 style={{ margin: 0, fontSize: "15px", fontWeight: "700", color: "#173042" }}>
            Website &amp; Mobile App CMS
          </h2>
          <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#94a3b8" }}>
            Manage institutional info, media, achievements, notices and settings.
          </p>
        </div>
      </div>

      {/* Main Category Bar */}
      <div
        style={{
          display: "flex",
          gap: "4px",
          background: "var(--white)",
          padding: "6px",
          borderRadius: "8px",
          border: "1px solid var(--gray-border)",
          marginBottom: "12px",
          overflowX: "auto",
        }}
      >
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => handleCategoryChange(cat.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 14px",
                border: "none",
                background: isActive ? "var(--primary)" : "transparent",
                color: isActive ? "#fff" : "#64748b",
                fontWeight: isActive ? "700" : "600",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "12px",
                transition: "all 0.15s ease",
                whiteSpace: "nowrap",
                fontFamily: "inherit",
              }}
            >
              <Icon size={14} color={isActive ? "#fff" : "#64748b"} />
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Sub-Tab Navigation Bar */}
      <div
        style={{
          display: "flex",
          gap: "4px",
          marginBottom: "16px",
          overflowX: "auto",
          paddingBottom: "4px",
          borderBottom: "2px solid var(--gray-border)",
        }}
      >
        {currentCategory.subTabs.map((sub) => {
          const isActive = activeSubTab === sub.id;
          return (
            <button
              key={sub.id}
              onClick={() => handleSubTabChange(sub.id)}
              style={{
                padding: "7px 14px",
                border: "none",
                borderBottom: isActive
                  ? "3px solid var(--primary)"
                  : "3px solid transparent",
                background: isActive ? "rgba(5, 131, 173, 0.07)" : "transparent",
                color: isActive ? "var(--primary)" : "#64748b",
                fontWeight: isActive ? "700" : "500",
                borderRadius: "6px 6px 0 0",
                cursor: "pointer",
                fontSize: "12px",
                transition: "all 0.15s ease",
                whiteSpace: "nowrap",
                fontFamily: "inherit",
              }}
            >
              {sub.label}
            </button>
          );
        })}
      </div>

      {/* Render Active Component */}
      <div>
        <ActiveComponent />
      </div>
    </div>
  );
};

export default WebsiteManagementPage;

import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  ClipboardList,
  Clock,
  Contact,
  FileText,
  Headphones,
  LayoutDashboard,
  Palette,
  HeartHandshake,
  ShieldCheck,
  Settings,
  ShoppingCart,
  UserPlus,
  Menu,
  MessageCircle,
  NotebookPen,
  Package,
  Plus,
  Receipt,
  Ruler,
  Scissors,
  Search,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  Gift,
} from "lucide-react";
import {
  IntroTitle,
  LandingCta,
  LandingFooter,
  LandingNav,
  SectionTag,
  SplitWords,
  StoreButtons,
} from "./landingKit.jsx";
import { prefersReducedMotion, useRevealOnScroll } from "./landingUtils.js";
import { PLANS } from "./plans.js";
import logo from "../../assets/Image/logog.png";
import pattern from "../../assets/Image/bg.png";
import photoStudio from "../../assets/Image/hero/designer-sewing.jpg";
import photoMeasuring from "../../assets/Image/hero/designer-measuring.jpg";
import photoPrintDress from "../../assets/Image/hero/model-print-dress.jpg";
import photoJacket from "../../assets/Image/hero/tailored-jacket.jpg";
import { SUBSCRIPTION_PRICING } from "../../config/subscriptionPricing.js";

import { useTranslation } from "react-i18next";
import { t as tx } from "../../i18n";

import { tl } from "../../i18n";


/* ───────────────────────── content ───────────────────────── */

/** Photo cards floating around the hero headline (free Unsplash photos, see assets/Image/hero/CREDITS.md). */
const HERO_PHOTOS = [
  { src: photoMeasuring, icon: Ruler, label: "14 measurements saved" },
  { src: photoStudio, icon: CalendarDays, label: "Fitting today · 10:30" },
  { src: photoJacket, icon: Scissors, label: "Order #2841 in progress" },
  { src: photoPrintDress, icon: Check, label: "Delivered · Paid ₦85,000" },
];

const PROBLEMS = [
  {
    icon: NotebookPen,
    title: "Measurements in notebooks",
    text: "Keep every client's sizes, styles and notes in one profile you can open anywhere.",
  },
  {
    icon: MessageCircle,
    title: "Orders lost in chats",
    text: "Turn scattered WhatsApp requests into tracked orders with clear due dates.",
  },
  {
    icon: Wallet,
    title: "Payments you forget to chase",
    text: "Send clean invoices and see at a glance who has paid and who still owes.",
  },
  {
    icon: Clock,
    title: "Fittings that slip by",
    text: "Get reminders before fittings and deliveries, not after the client calls.",
  },
];

const TOOLS = [
  {
    tag: "01 / CLIENTS & MEASUREMENTS",
    title: "Every client, perfectly measured",
    text: "Profiles with measurements, style notes, photos and full order history, ready before the client walks in.",
    widgetLabel: "CLIENT PROFILE",
    widgetTitle: "Aisha B. · 14 measurements",
    widgetNote: "Last updated at her fitting",
    icon: Ruler,
  },
  {
    tag: "02 / ORDERS",
    title: "Orders that move themselves forward",
    text: "Track every custom and bespoke order from fabric to delivery, with due dates you can't miss.",
    widgetLabel: "ORDER #2841",
    widgetTitle: "Agbada set · In production",
    widgetNote: "Due in 3 days",
    icon: Scissors,
  },
  {
    tag: "03 / INVOICES & PAYMENTS",
    title: "Get paid without the awkward chase",
    text: "Create branded invoices in seconds and see deposits, balances and overdue payments in one place.",
    widgetLabel: "INVOICE INV-0192",
    widgetTitle: "₦85,000 · Deposit received",
    widgetNote: "Balance due on delivery",
    icon: Receipt,
  },
  {
    tag: "04 / BUSINESS INSIGHTS",
    title: "Know exactly how your brand is doing",
    text: "Revenue, expenses and best-selling styles turned into a clear picture of what needs your attention.",
    widgetLabel: "THIS MONTH",
    widgetTitle: "Revenue up 18%",
    widgetNote: "Your top style: Bridal",
    icon: TrendingUp,
  },
];

const FLOWS = [
  { icon: Ruler, title: "Client measurements", text: "Capture sizes once. Reuse them on every order." },
  { icon: ShoppingBag, title: "Custom orders", text: "From request to delivery, every step in view." },
  { icon: Receipt, title: "Invoices", text: "Professional invoices your clients take seriously." },
  { icon: Package, title: "Inventory alerts", text: "Know when fabric and materials are running low." },
  { icon: CalendarDays, title: "Appointments", text: "Fittings and pickups, synced to your calendar." },
  { icon: Bell, title: "Daily brief", text: "Your day's orders and payments, every morning." },
  { icon: Palette, title: "Custom designs", text: "Manage bespoke designs and tailor-made orders seamlessly." },
  { icon: Wallet, title: "Finance", text: "Monitor revenue, expenses, and business performance." },
  { icon: HeartHandshake, title: "CRM", text: "Strengthen customer relationships and engagement." },
  { icon: ShieldCheck, title: "Roles & permissions", text: "Control team access with role-based permissions." },
];


/** Reviews from designers. Each shows the first letter of the name instead of a photo. */
const TESTIMONIALS = [
  {
    name: "Maryam Masud Mahmud",
    business: "MAHAFS Fashion World",
    headline: "No more stress over my numbers.",
    quote: "It has saved me the stress of calculating my revenue and keeping records of sales and inventory.",
  },
  {
    name: "Fatiimah",
    business: "Fatiimah Clothing",
    headline: "Managing my records is so much easier.",
    quote:
      "Being one of the few designers chosen to test Fashion Tally before launch has been such a smooth experience. It has made managing my fashion records so much easier and more organised.",
  },
  {
    name: "Umma Baffa",
    business: "Closet Cloud Nigeria",
    headline: "A smoother way to run a fashion business.",
    quote:
      "Fashion Tally has opened my eyes to how much smoother fashion business operations can be. It helps me stay organised, track my workflow and manage things I used to do manually.",
  },
  {
    name: "Munira Nuhu",
    business: "MNM's Clothing",
    headline: "Everything in one place.",
    quote:
      "Fashion Tally has made it so much easier for me to stay organised, manage my client orders, and keep detailed records of all my business activities in one place.",
  },
  {
    name: "Khadijah Labaran",
    business: "Fashion Designer",
    headline: "Impressive and promising.",
    quote:
      "I really appreciate the opportunity to test it, and from what I've seen so far, it is impressive and promising. I'm excited to see how it grows.",
  },
];

/** FAQ (the original Contact page questions). "All" shows every question; the rest are the categories. */
/** The first letter of a name, for the round letter that stands in for a photo. */
const initialOf = (name) => String(name || "").trim().charAt(0).toUpperCase();

const FAQ_ITEMS = [
  {
    category: "Getting Started",
    q: "How quickly can I get started?",
    a: "You can start using FashionTally immediately after signing up. Our onboarding process takes less than 10 minutes, and we provide guided tutorials to help you set up your first clients and orders. Plus, our team offers free onboarding calls to ensure you're set up for success.",
  },
  {
    category: "Support",
    q: "Do you offer training and support?",
    a: "Absolutely! We provide comprehensive onboarding, video tutorials, documentation, live chat support, and ongoing customer success management. Our team includes former fashion designers who understand your unique challenges and can provide industry-specific guidance.",
  },
  {
    category: "Data Migration",
    q: "Can I import my existing client data?",
    a: "Yes! We support importing client data from Excel/CSV files, and our team can help migrate data from other systems like spreadsheets, other CRMs, or manual records. We also offer free data migration assistance for all new customers.",
  },
  {
    category: "Security",
    q: "Is my data secure?",
    a: "Security is our top priority. We use enterprise-grade encryption, secure cloud hosting with AWS, regular automated backups, and comply with international data protection standards. Your data is protected with the same security measures used by major financial institutions.",
  },
  {
    category: "Billing",
    q: "What payment methods do you accept?",
    a: "We accept all major credit cards, debit cards, bank transfers, and mobile money payments including Paystack, Flutterwave, and other Nigerian payment providers. All transactions are secured with 256-bit SSL encryption.",
  },
  {
    category: "Billing",
    q: "Can I cancel my subscription anytime?",
    a: "Yes, you can cancel your subscription at any time with no cancellation fees. Your data remains accessible for 30 days after cancellation, giving you time to export your information if needed.",
  },
];

const FAQ = {
  All: FAQ_ITEMS,
  ...FAQ_ITEMS.reduce((groups, item) => {
    (groups[item.category] ||= []).push(item);
    return groups;
  }, {}),
};

/* ───────────────────────── animation helpers ───────────────────────── */

/** Runs `onFrame(progress)` while the element passes through the viewport (0 → 1). */
function useScrollProgress(ref, onFrame) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const progress = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height * 0.35)));
      onFrame(progress);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref, onFrame]);
}

/** Paragraph that lights up word by word as you scroll past it. */
function ScrollHighlight({ text, className = "" }) {
  useTranslation(); // re-render when the language changes
  const ref = useRef(null);
  const words = useMemo(() => text.split(" "), [text]);
  const [lit, setLit] = useState(prefersReducedMotion() ? words.length : 0);
  const onFrame = useMemo(
    () => (p) => {
      if (prefersReducedMotion()) return;
      const eased = Math.min(1, Math.max(0, (p - 0.15) / 0.55));
      setLit(Math.round(eased * words.length));
    },
    [words.length],
  );
  useScrollProgress(ref, onFrame);
  return (
    <p ref={ref} className={`lx-highlight ${className}`}>
      {words.map((word, i) => (
        <span key={`${word}-${i}`} className={i < lit ? "is-lit" : ""}>
          {tl(word)}{" "}
        </span>
      ))}
    </p>
  );
}

/** Number that counts up the first time it is seen. */
function CountUp({ to, prefix = "", suffix = "", duration = 1400, format }) {
  useTranslation(); // re-render when the language changes
  const ref = useRef(null);
  const [value, setValue] = useState(prefersReducedMotion() ? to : 0);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return undefined;
    let raf = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / duration);
        setValue(Math.round(to * (1 - Math.pow(1 - t, 3))));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to, duration]);
  return (
    <span ref={ref}>
      {tl(prefix)}
      {tl(format ? format(value) : value.toLocaleString())}
      {tl(suffix)}
    </span>
  );
}

/** Text that types itself out, pauses, then moves to the next line. */
function Typewriter({ lines }) {
  useTranslation(); // re-render when the language changes
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? lines[0] : ""));
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const full = lines[index];
    let i = 0;
    let timer;
    const type = () => {
      i += 1;
      setShown(full.slice(0, i));
      if (i < full.length) timer = setTimeout(type, 45);
      else timer = setTimeout(() => setIndex((n) => (n + 1) % lines.length), 2200);
    };
    timer = setTimeout(type, 400);
    return () => clearTimeout(timer);
  }, [index, lines]);
  return (
    <span className="lx-type">
      {tl(shown)}
      <span className="lx-caret" aria-hidden="true" />
    </span>
  );
}

/* ───────────────────────── product mock-ups ───────────────────────── */
/* These copy the real web dashboard and mobile app layouts, filled with sample data. */

const WEB_NAV = [
  [LayoutDashboard, "Dashboard Overview"],
  [Users, "Clients Management"],
  [Package, "Inventory"],
  [Palette, "Designs"],
  [ShoppingCart, "Order Management"],
  [FileText, "Invoice"],
  [CalendarDays, "Appointments"],
  [TrendingUp, "Finances"],
  [Contact, "CRM"],
  [Settings, "More Settings"],
];

/** ₦1,240,000 → "1.24M", like the app's compact money display. */
const millions = (n) => `${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, "")}M`;

const SAMPLE_STATS = [
  { icon: Wallet, value: <CountUp to={1240000} prefix="₦" format={millions} />, label: "Total Revenue", note: "+18.0% from last month", tone: "up" },
  { icon: Users, value: <CountUp to={48} />, unit: "clients", label: "Active Clients", note: "6 new this month", tone: "up" },
  { icon: ClipboardList, value: <CountUp to={12} />, unit: "orders", label: "Pending Orders", note: "3 due this week", tone: "warn" },
  { icon: Package, value: <CountUp to={2900000} prefix="₦" format={millions} />, label: "Inventory Value", note: "24 items in stock", tone: "up" },
];

function WebDashboardMock() {
  const { t: tx } = useTranslation();
  return (
    <div className="lx-dash">
      <aside className="lx-dash-side">
        <div className="lx-dash-brand">
          <img src={logo} alt="" />
          <span>FashionTally</span>
        </div>
        <div className="lx-dash-profile">
          <span className="lx-dash-avatar">{tx("auto.fa_c919")}</span>
          <div>
            <b>{tx("auto.fatimaAtelier_6bd8")}</b>
            <small>{tx("auto.designer_639d")}</small>
            <small>{tx("auto.helloFatimaNg_2cf4")}</small>
          </div>
        </div>
        <nav className="lx-dash-nav">
          {WEB_NAV.map(([icon, label], i) => (
            <span key={label} className={i === 0 ? "is-active" : ""} style={i === 0 ? { backgroundImage: `url(${pattern})` } : undefined}>
              {tl(createElement(icon))} {tl(label)}
            </span>
          ))}
        </nav>
        <span className="lx-dash-support">
          <Headphones />{" "}{tx("auto.expertSupport_d254")}
        </span>
      </aside>

      <div className="lx-dash-main">
        <div className="lx-dash-banner" style={{ backgroundImage: `url(${pattern})` }}>
          <div>
            <div className="lx-dash-hello">
              <span className="lx-dash-avatar lx-dash-avatar-lg">F</span>
              <h4>{tx("auto.welcomeBackFatima_4b22")}</h4>
            </div>
            <p>{tx("auto.hereSAnOverviewOf_3f5f")}</p>
          </div>
          <span className="lx-dash-bell">
            <Bell />
            <i>3</i>
          </span>
        </div>

        <h5 className="lx-dash-title">{tx("auto.quickActions_c408")}</h5>
        <div className="lx-dash-actions">
          {[
            [ClipboardList, "New Order"],
            [UserPlus, "New Client"],
            [Plus, "Add Inventory"],
            [Contact, "CRM"],
          ].map(([icon, label]) => (
            <div key={label} className="lx-dash-action">
              <span>
                {tl(createElement(icon))}
              </span>
              {tl(label)}
            </div>
          ))}
        </div>

        <div className="lx-dash-row">
          <h5 className="lx-dash-title">{tx("auto.todaySSchedule_7ed2")}</h5>
          <small>{tx("auto.seeMore_c510")}</small>
        </div>
        <div className="lx-dash-schedule">
          <div>
            <b>{tx("auto.1030Am_7d98")}</b>
            <span>
              <Users />{" "}{tx("auto.aishaBello_7895")}
            </span>
            <small>{tx("auto.bridalGownFinalFitting_7bac")}</small>
          </div>
          <em>{tx("auto.confirmed_8cc7")}</em>
        </div>

        <div className="lx-dash-stats">
          {SAMPLE_STATS.map(({ icon, value, unit, label, note, tone }) => (
            <div key={label} className="lx-dash-stat">
              <div className="lx-dash-stat-top">
                <span>
                  {tl(createElement(icon))}
                </span>
                <strong>{tl(value)}</strong>
                {unit && <small>{tl(unit)}</small>}
              </div>
              <p>{tl(label)}</p>
              <em className={`is-${tone}`}>{tl(note)}</em>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** FashionTally AI answering a question, shown on the hero picture (example numbers) */
function AiChatMock() {
  return (
    <div className="lx-aichat" aria-hidden="true">
      <div className="lx-aichat-head">
        <span>
          <Sparkles size={14} />
        </span>
        <b>FashionTally AI</b>
      </div>
      <p className="lx-aichat-you">{tl("Who still owes me money?")}</p>
      <p className="lx-aichat-ai">{tl("3 clients owe you ₦185,000.")}</p>
    </div>
  );
}

function PhoneMock() {
  const { t: tx } = useTranslation();
  return (
    <div className="lx-phone" aria-hidden="true">
      <div className="lx-phone-screen">
        <div className="lx-phone-head" style={{ backgroundImage: `url(${pattern})` }}>
          <div className="lx-phone-status">
            <b>9:41</b>
            <span />
          </div>
          <div className="lx-phone-bar">
            <Menu />
            <b>{tx("auto.dashboard_d87f")}</b>
            <Bell />
          </div>
          <div className="lx-phone-hello">
            <span className="lx-dash-avatar">F</span>
            <p>
              {tx("auto.welcomeBack_8c8b")}
              <br />
              {tx("auto.fatima_545d")}
            </p>
          </div>
        </div>
        <div className="lx-phone-sheet">
          <h6>{tx("auto.quickActions_c408")}</h6>
          <div className="lx-phone-actions">
            {[
              [ClipboardList, "New Order"],
              [UserPlus, "New Client"],
              [Plus, "Add Inventory"],
            ].map(([icon, label]) => (
              <div key={label}>
                <span>
                  {tl(createElement(icon))}
                </span>
                {tl(label)}
              </div>
            ))}
          </div>
          <h6>{tx("auto.todaySSchedule_7ed2")}</h6>
          <div className="lx-phone-sched">
            <b>10:30</b>
            <div>
              <strong>{tx("auto.aishaBello_7895")}</strong>
              <small>{tx("auto.finalFitting_b71d")}</small>
            </div>
          </div>
          <div className="lx-phone-date">
            <b>{tx("auto.fridayNov6_f4a6")}</b>
            <small>{tx("auto.updatedNow_5ed9")}</small>
          </div>
          <div className="lx-phone-stats">
            {SAMPLE_STATS.map(({ icon, value, unit, label, note, tone }) => (
              <div key={label}>
                <div className="lx-phone-stat-top">
                  {tl(createElement(icon))}
                  <strong>{tl(value)}</strong>
                  {unit && <small>{tl(unit)}</small>}
                </div>
                <p>{tl(label)}</p>
                <em className={`is-${tone}`}>{tl(note)}</em>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── page ───────────────────────── */

const Home = () => {
  const { t: tx } = useTranslation();
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const mockRef = useRef(null);
  const [cycle, setCycle] = useState("monthly");
  const [story, setStory] = useState(0);
  const [faqTab, setFaqTab] = useState("All");
  const [openFaq, setOpenFaq] = useState(0);

  useRevealOnScroll(rootRef);

  // Arriving from another page via /#pricing etc.: jump to that section once it exists.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return undefined;
    const t = setTimeout(() => document.getElementById(id)?.scrollIntoView(), 60);
    return () => clearTimeout(t);
  }, []);

  // Hero dashboard tilts flat as you scroll into it.
  const onMockFrame = useMemo(
    () => (p) => {
      const el = mockRef.current;
      if (!el || prefersReducedMotion()) return;
      const t = Math.min(1, p / 0.6);
      el.style.setProperty("--tilt", `${(1 - t) * 22}deg`);
      el.style.setProperty("--lift", `${(1 - t) * 60}px`);
      el.style.setProperty("--zoom", `${0.9 + t * 0.1}`);
    },
    [],
  );
  useScrollProgress(mockRef, onMockFrame);

  // Stories rotate on their own until the visitor uses the arrows.
  const [autoplay, setAutoplay] = useState(true);
  useEffect(() => {
    if (!autoplay || prefersReducedMotion()) return undefined;
    const id = setInterval(() => setStory((s) => (s + 1) % TESTIMONIALS.length), 6500);
    return () => clearInterval(id);
  }, [autoplay]);
  const goStory = (dir) => {
    setAutoplay(false);
    setStory((s) => (s + dir + TESTIMONIALS.length) % TESTIMONIALS.length);
  };

  const yearlySaving = Math.round(
    (1 - SUBSCRIPTION_PRICING.growth.yearly / (SUBSCRIPTION_PRICING.growth.monthly * 12)) * 100,
  );

  const choosePlan = (plan) => {
    if (plan.key === "custom") navigate("/contact");
    else navigate(`/signup?plan=${plan.key}&cycle=${cycle}`);
  };

  const current = TESTIMONIALS[story];

  return (
    <div className="lx" ref={rootRef}>
      <LandingNav onHome />

      {/* ── Hero ── */}
      <section className="lx-hero" id="top">
        <div className="lx-hero-glow" aria-hidden="true" />
        {/* Growth Partner (Refer & Earn): signed-in users open their code, visitors sign up first */}
        <div className="lx-fade" style={{ animationDelay: "0.05s" }}>
          <button
            type="button"
            className="lx-hero-promo"
            onClick={() => {
              let signedIn = false;
              try {
                signedIn = Boolean(localStorage.getItem("authToken"));
              } catch {
                /* storage blocked */
              }
              navigate(signedIn ? "/dashboard/settings?panel=referral" : "/signup");
            }}
          >
            <span className="lx-hero-promo-tag">
              <Gift size={12} strokeWidth={2.4} /> Growth Partner
            </span>
            <span className="lx-hero-promo-text">
              Earn up to <b>₦3,000</b> <span className="lx-hero-promo-long">for every designer you refer</span>
              <span className="lx-hero-promo-sub"> · Refer &amp; Earn</span>
            </span>
            <ArrowRight size={14} className="lx-hero-promo-arrow" />
          </button>
        </div>
        <p className="lx-hero-ai lx-fade" style={{ animationDelay: "0.1s" }}>
          <Sparkles size={14} aria-hidden="true" /> {tl("Now with FashionTally AI")}
        </p>
        <IntroTitle
          className="lx-hero-title lx-hero-title-long"
          lines={["Your Fashion Business", "Deserves Better Management."]}
        />
        <p className="lx-hero-sub lx-fade" style={{ animationDelay: "0.75s" }}>
          {tx("auto.clientsMeasurementsOrdersInvoice_8e6e")}
        </p>
        <div className="lx-hero-ctas lx-fade" style={{ animationDelay: "0.9s" }}>
          <button type="button" className="lx-btn lx-btn-dark" onClick={() => navigate("/signup")}>
            <span className="lx-btn-roll" data-text="Start your free trial">
              {tx("auto.startYourFreeTrial_777c")}
            </span>
          </button>
          <button type="button" className="lx-btn lx-btn-ghost" onClick={() => navigate("/schedule-demo")}>
            {tx("auto.bookADemo_a83d")}{" "}<ArrowUpRight size={16} />
          </button>
        </div>
        <div className="lx-fade" style={{ animationDelay: "1.05s" }}>
          <StoreButtons />
        </div>

        {/* Dashboard mock-up */}
        <div className="lx-mock-stage">
          <div className="lx-mock" ref={mockRef}>
            <div className="lx-mock-bar">
              <span />
              <span />
              <span />
              <p>{tx("auto.appFashiontallyCom_5424")}</p>
            </div>
            <WebDashboardMock />
          </div>
          <PhoneMock />
          <AiChatMock />
        </div>
      </section>

      {/* ── 01 Platform ── */}
      <section className="lx-section lx-light" id="platform">
        <div className="lx-wrap">
          <div className="lx-platform-top">
            <div>
              <SectionTag>{tx("auto.01ThePlatform_ddd8")}</SectionTag>
              <ScrollHighlight
                className="lx-statement"
                text={tx("auto.greatFashionFeelsEffortlessFashi_2f9f")}
              />
              <p className="lx-lead" data-reveal>
                {tx("auto.lessFlippingThroughNotebooksFewe_4090")}
              </p>
            </div>

            {/* Designer photos */}
            <div className="lx-platform-photos" aria-hidden="true" data-reveal>
              {HERO_PHOTOS.map((photo, i) => (
                <figure key={photo.src} className={`lx-pp lx-pp-${i + 1}`}>
                  <img src={photo.src} alt="" loading="lazy" />
                  <figcaption>
                    {tl(createElement(photo.icon, { size: 14 }))}
                    {tl(photo.label)}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
          <div className="lx-stats">
            <div data-reveal>
              <p>{tx("auto.toolsInOneWorkspace_dee2")}</p>
              <strong>
                <CountUp to={7} suffix="" />
              </strong>
            </div>
            <div data-reveal style={{ transitionDelay: "0.1s" }}>
              <p>{tx("auto.webAndroidIos_4740")}</p>
              <strong>
                <CountUp to={3} />
              </strong>
            </div>
            <div data-reveal style={{ transitionDelay: "0.2s" }}>
              <p>{tx("auto.yourDataYourBusiness_3f2d")}</p>
              <strong>
                <CountUp to={100} suffix="%" />
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* ── 02 Problems ── */}
      <section className="lx-section lx-light lx-tight-top">
        <div className="lx-wrap">
          <SectionTag>{tx("auto.02ABetterWayTo_c63b")}</SectionTag>
          <SplitWords text={tx("auto.youHaveBetterThingsTo_4b3d")} className="lx-h2" />
          <div className="lx-problems">
            {PROBLEMS.map((item, i) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="lx-problem" data-reveal style={{ transitionDelay: `${i * 0.08}s` }}>
                  <span className="lx-num">0{i + 1}</span>
                  <Icon size={22} strokeWidth={1.6} />
                  <h3>{tl(item.title)}</h3>
                  <p>{tl(item.text)}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 03 In sync ── */}
      <section className="lx-section lx-dark">
        <div className="lx-wrap lx-center">
          <SectionTag>{tx("auto.03EverythingInSync_f94d")}</SectionTag>
          <SplitWords text={tx("auto.oneQuietEngineYourEntire_7b5e")} className="lx-h2" />
          <div className="lx-orbit" data-reveal>
            <div className="lx-orbit-ring lx-orbit-ring-1">
              {[Users, Ruler, ShoppingBag, Receipt].map((Icon, i) => (
                <span key={i} className="lx-orbit-node" style={{ "--i": i, "--n": 4 }}>
                  <Icon size={18} />
                </span>
              ))}
            </div>
            <div className="lx-orbit-ring lx-orbit-ring-2">
              {[Package, CalendarDays, Wallet, TrendingUp, Bell, Scissors].map((Icon, i) => (
                <span key={i} className="lx-orbit-node" style={{ "--i": i, "--n": 6 }}>
                  <Icon size={18} />
                </span>
              ))}
            </div>
            <div className="lx-orbit-core">
              <img src={logo} alt="" />
            </div>
          </div>
          <div className="lx-ask" data-reveal>
            <Search size={18} />
            <Typewriter
              lines={[
                "Which orders are due this week?",
                "Who still owes me a balance?",
                "When is Aisha's next fitting?",
                "What fabric is running low?",
              ]}
            />
            <span className="lx-ask-btn">
              <ArrowRight size={16} />
            </span>
          </div>
        </div>
      </section>

      {/* ── 04 Tools (stacking cards) ── */}
      <section className="lx-section lx-dark lx-tight-top" id="tools">
        <div className="lx-wrap">
          <SectionTag>{tx("auto.04MeetYourNewTools_9ed2")}</SectionTag>
          <SplitWords text={tx("auto.aLittleOrderAtEvery_8e8a")} className="lx-h2" />
          <div className="lx-stack">
            {TOOLS.map((tool, i) => {
              const Icon = tool.icon;
              return (
                <article key={tool.tag} className="lx-stack-card" style={{ "--i": i }}>
                  <div className="lx-stack-copy">
                    <p className="lx-tag lx-tag-muted">{tl(tool.tag)}</p>
                    <h3>{tl(tool.title)}</h3>
                    <p>{tl(tool.text)}</p>
                  </div>
                  <div className="lx-widget">
                    <div className="lx-widget-icon">
                      <Icon size={22} />
                    </div>
                    <small>{tl(tool.widgetLabel)}</small>
                    <strong>{tl(tool.widgetTitle)}</strong>
                    <span>
                      <Check size={14} /> {tl(tool.widgetNote)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 05 Workflows ── */}
      <section className="lx-section lx-light" id="workflows">
        <div className="lx-wrap">
          <SectionTag>{tx("auto.05SmallStartsBigPossibilities_247f")}</SectionTag>
          <SplitWords text={tx("auto.startWithTheWorkYou_c9b9")} className="lx-h2" />
          <div className="lx-flows">
            {FLOWS.map((flow, i) => {
              const Icon = flow.icon;
              return (
                <article key={flow.title} className="lx-flow" data-reveal style={{ transitionDelay: `${(i % 3) * 0.08}s` }}>
                  <p className="lx-flow-tag">{tx("auto.flow_e04d")}{" "}{String(i + 1).padStart(2, "0")}</p>
                  <div className="lx-flow-icon">
                    <Icon size={22} strokeWidth={1.6} />
                  </div>
                  <h3>{tl(flow.title)}</h3>
                  <p>{tl(flow.text)}</p>
                  <span className="lx-flow-arrow">
                    <ArrowUpRight size={18} />
                  </span>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 06 Pricing ── */}
      <section className="lx-section lx-light lx-tight-top" id="pricing">
        <div className="lx-wrap">
          <SectionTag>{tx("auto.06RoomToGrow_81f6")}</SectionTag>
          <div className="lx-pricing-head">
            <SplitWords text={tx("auto.aPlanForYourNext_cf6e")} className="lx-h2" />
            <div className="lx-toggle" role="tablist" aria-label="Billing cycle" data-reveal>
              <span className={`lx-toggle-pill ${cycle === "yearly" ? "is-right" : ""}`} aria-hidden="true" />
              <button
                type="button"
                role="tab"
                aria-selected={cycle === "monthly"}
                className={cycle === "monthly" ? "is-active" : ""}
                onClick={() => setCycle("monthly")}
              >
                {tx("auto.monthly_d31e")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={cycle === "yearly"}
                className={cycle === "yearly" ? "is-active" : ""}
                onClick={() => setCycle("yearly")}
              >
                {tx("auto.yearly_7622")}{" "}<em>{tx("auto.save_efc0")}{" "}{tl(yearlySaving)}%</em>
              </button>
            </div>
          </div>
          <div className="lx-plans">
            {PLANS.map((plan, i) => {
              const price = SUBSCRIPTION_PRICING[plan.key]?.[cycle];
              return (
                <article
                  key={plan.key}
                  className={`lx-plan ${plan.popular ? "is-popular" : ""}`}
                  data-reveal
                  style={{ transitionDelay: `${i * 0.08}s` }}
                >
                  <div className="lx-plan-top">
                    <h3>{tl(plan.name)}</h3>
                    {plan.popular && <span className="lx-badge">{tx("auto.mostPopular_5adb")}</span>}
                  </div>
                  <div className="lx-price">
                    {price ? (
                      <>
                        <strong key={`${plan.key}-${cycle}`} className="lx-price-num">
                          ₦{price.toLocaleString()}
                        </strong>
                        <span>/ {tl(cycle === "monthly" ? "month" : "year")}</span>
                      </>
                    ) : (
                      <strong className="lx-price-num">{tx("auto.letSTalk_48cd")}</strong>
                    )}
                  </div>
                  <p className="lx-plan-note">
                    {price
                      ? cycle === "monthly"
                        ? tx("auto.billedMonthlyCancelAnytime_399f")
                        : tx("auto.billedOnceAYear_cbb8")
                      : tx("auto.pricingBuiltAroundYourBrand_4120")}
                  </p>
                  <p className="lx-plan-blurb">{tl(plan.blurb)}</p>
                  <ul>
                    {plan.features.map((f) => (
                      <li key={f}>
                        <Check size={15} /> {tl(f)}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className={`lx-btn ${plan.popular ? "lx-btn-accent" : "lx-btn-dark"} lx-btn-block`}
                    onClick={() => choosePlan(plan)}
                  >
                    <span
                      className="lx-btn-roll"
                      data-text={plan.key === "custom" ? "Contact us" : `Choose ${plan.name}`}
                    >
                      {tl(plan.key === "custom" ? tx("auto.contactUs_4832") : `Choose ${plan.name}`)}
                    </span>
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 07 Stories ── */}
      <section className="lx-section lx-dark" id="stories">
        <div className="lx-wrap">
          <div className="lx-stories-head">
            <div>
              <SectionTag>{tx("auto.07Reviews_0b31")}</SectionTag>
              <SplitWords text={tx("auto.lessStressMoreRoomTo_79ae")} className="lx-h2" />
            </div>
            <div className="lx-arrows">
              <button type="button" aria-label="Previous story" onClick={() => goStory(-1)}>
                <ArrowLeft size={18} />
              </button>
              <button type="button" aria-label="Next story" onClick={() => goStory(1)}>
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
          <div className="lx-story" data-reveal>
            <div className="lx-story-photo lx-initial" key={`p-${story}`} aria-hidden="true">
              {initialOf(current.name)}
            </div>
            <div className="lx-story-copy" key={`c-${story}`}>
              <p className="lx-tag lx-tag-muted">{current.headline.toUpperCase()}</p>
              <blockquote>“{tl(current.quote)}”</blockquote>
              <div className="lx-story-who">
                <strong>{tl(current.name)}</strong>
                <span>{tl(current.business)}</span>
              </div>
              <div className="lx-dots">
                {TESTIMONIALS.map((t, i) => (
                  <button
                    type="button"
                    key={t.name}
                    aria-label={`Show story ${i + 1}`}
                    className={i === story ? "is-active" : ""}
                    onClick={() => {
                      setAutoplay(false);
                      setStory(i);
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
          {/* Floating reviews: an endless, slowly drifting row (pauses on hover) */}
          <div className="lx-review-marquee" data-reveal>
            <div className="lx-review-track">
              {[...TESTIMONIALS, ...TESTIMONIALS].map((t, i) => (
                <figure className="lx-review-card" key={`${t.name}-${i}`} aria-hidden={i >= TESTIMONIALS.length}>
                  <div className="lx-review-stars" aria-label="5 out of 5 stars">
                    ★★★★★
                  </div>
                  <blockquote>“{tl(t.quote)}”</blockquote>
                  <figcaption>
                    <i className="lx-initial lx-initial-sm" aria-hidden="true">{initialOf(t.name)}</i>
                    <span>
                      <b>{tl(t.name)}</b>
                      <small>{tl(t.business)}</small>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── 08 FAQ ── */}
      <section className="lx-section lx-light" id="faq">
        <div className="lx-wrap lx-faq">
          <div>
            <SectionTag>{tx("auto.08ALittleMoreClarity_9e7e")}</SectionTag>
            <SplitWords text={tx("auto.answersToTheQuestionsWe_a468")} className="lx-h2" />
            <div className="lx-faq-tabs" data-reveal>
              {Object.keys(FAQ).map((tab) => (
                <button
                  type="button"
                  key={tab}
                  className={tab === faqTab ? "is-active" : ""}
                  onClick={() => {
                    setFaqTab(tab);
                    setOpenFaq(0);
                  }}
                >
                  {tl(tab)}
                </button>
              ))}
            </div>
          </div>
          <div className="lx-faq-list" data-reveal>
            {FAQ[faqTab].map(({ q, a }, i) => {
              const open = openFaq === i;
              return (
                <div key={q} className={`lx-faq-item ${open ? "is-open" : ""}`}>
                  <button type="button" aria-expanded={open} onClick={() => setOpenFaq(open ? -1 : i)}>
                    <span>{tl(q)}</span>
                    <Plus size={18} />
                  </button>
                  <div className="lx-faq-answer">
                    <p>{tl(a)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <LandingCta />
      <LandingFooter onHome />
    </div>
  );
};

export default Home;

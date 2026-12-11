import { Mail } from "lucide-react";
import { useTranslation } from "react-i18next";
import LegalPage from "../Home/LegalPage.jsx";
import { tl } from "../../i18n";

// Public page (no login). Google Play's Data safety form links here:
// it must say how to delete an account, how to delete only some data, and what is kept.
const EMAIL = "support@fashiontally.com";
const mailto = (subject) => `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;

const SECTIONS = [
  {
    title: "1. Delete your account in the app",
    content: "This is the fastest way. Your account is deleted as soon as you confirm.",
    list: [
      "Open the FashionTally app and log in.",
      "Tap More.",
      "Scroll down and tap Delete Account.",
      "Tap Delete Account again to confirm.",
    ],
  },
  {
    title: "2. Delete your account by email",
    content: "You don't need the app for this. Send us an email and we will delete your account for you.",
    list: [
      "Write to support@fashiontally.com from the email address you use for FashionTally.",
      "Use the subject: Delete my account.",
      "We may ask you to confirm that the account is yours before we delete it.",
    ],
  },
  {
    title: "3. Delete only some of your data",
    content: "You can keep your account and remove only some information.",
    list: [
      "In the app, open the customer, order, invoice or other record and delete it.",
      "Or write to support@fashiontally.com with the subject: Delete my data. Tell us what you want removed.",
    ],
  },
  {
    title: "4. What is deleted with your account",
    content: "Deleting your account permanently removes:",
    list: [
      "Your login, profile, settings and brand details",
      "Your customers and their measurements",
      "Your orders, designs, invoices and inventory",
      "Your appointments and financial records",
      "Your team members and their logins",
      "Your payment records and support tickets in FashionTally",
    ],
  },
  {
    title: "5. What may be kept",
    content:
      "Some information may remain after your account is deleted. We keep it only as long as needed for legal, accounting or security reasons. Email us if you want any of it removed.",
    list: [
      "Uploaded pictures, AI chats, notifications, payment links and referral records",
      "Payment records held by our payment providers, under their own rules",
      "Backup copies, until they are replaced",
    ],
  },
  {
    title: "Before you delete",
    content:
      "Deleting your account cannot be undone. Save anything you need, and cancel any paid plan first. A team member who deletes their account removes only their own login, not the business.",
  },
];

export default function DeleteAccount() {
  useTranslation(); // re-render when the language changes
  return (
    <LegalPage
      eyebrow="LEGAL / DELETE ACCOUNT"
      titleLines={["Delete your account."]}
      lastUpdated="11th December 2026"
      intro="How to delete your FashionTally account, or only some of your data."
      sections={SECTIONS}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, margin: "8px 0 24px" }}>
        <a className="lx-btn lx-btn-light lx-btn-sm" href={mailto("Delete my account")}>
          <Mail size={15} /> {tl("Request account deletion")}
        </a>
        <a className="lx-btn lx-btn-light lx-btn-sm" href={mailto("Delete my data")}>
          <Mail size={15} /> {tl("Request data deletion")}
        </a>
      </div>
    </LegalPage>
  );
}

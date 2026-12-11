import { useTranslation } from "react-i18next";

/** "Powered by FashionTally" at the bottom of an invoice PDF (inline styles: html2canvas draws it) */
const InvoicePoweredBy = () => {
  const { t: tx } = useTranslation();
  return (
    <p
      style={{
        marginTop: "32px",
        marginBottom: 0,
        paddingTop: "16px",
        borderTop: "1px solid #e5e7eb",
        textAlign: "center",
        fontSize: "13px",
        color: "#6b7280",
      }}
    >
      {tx("auto.poweredBy_6897")}{" "}
      <span style={{ color: "#16988d", fontWeight: 600 }}>FashionTally</span>
    </p>
  );
};

export default InvoicePoweredBy;

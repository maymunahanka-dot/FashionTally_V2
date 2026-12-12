import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ImageIcon, Palette, Landmark, Sparkles, X } from "lucide-react";
import { useNewAuth } from "../../contexts/NewAuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import { tl } from "../../i18n";
import "./BrandSetupPrompt.css";

/** Set after a brand-new Google sign-up; the popup shows once on the dashboard */
export const BRAND_PROMPT_KEY = "ft_brand_setup_prompt";

const initialsOf = (name) =>
  String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "FT";

const BrandSetupPrompt = () => {
  const { user } = useNewAuth();
  const { actualTheme } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(BRAND_PROMPT_KEY) === "1";
    } catch {
      return false;
    }
  });

  const close = () => {
    try {
      localStorage.removeItem(BRAND_PROMPT_KEY);
    } catch {
      /* private mode */
    }
    setOpen(false);
  };

  const setUpBrand = () => {
    close();
    navigate("/dashboard/settings?panel=brand");
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  const name = user?.businessName || user?.name || "";
  const firstName = String(user?.name || "").trim().split(" ")[0];

  return (
    <div className="bsp-overlay" data-theme={actualTheme} onClick={close}>
      <div
        className="bsp-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bsp-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="bsp-close" onClick={close} aria-label={tl("Close")}>
          <X size={18} />
        </button>

        <div className="bsp-hero">
          <span className="bsp-spark bsp-spark-1"><Sparkles size={16} /></span>
          <span className="bsp-spark bsp-spark-2"><Sparkles size={12} /></span>
          <span className="bsp-spark bsp-spark-3"><Sparkles size={14} /></span>

          {/* A little invoice that "becomes" the user's brand */}
          <div className="bsp-doc">
            <div className="bsp-doc-head">
              <div className="bsp-doc-logo">{initialsOf(name)}</div>
              <div className="bsp-doc-lines">
                <span className="bsp-line bsp-line-strong" />
                <span className="bsp-line bsp-line-short" />
              </div>
            </div>
            <div className="bsp-doc-body">
              <span className="bsp-line" />
              <span className="bsp-line" />
              <span className="bsp-line bsp-line-short" />
            </div>
            <div className="bsp-doc-foot">
              <span className="bsp-swatch bsp-swatch-1" />
              <span className="bsp-swatch bsp-swatch-2" />
              <span className="bsp-swatch bsp-swatch-3" />
              <span className="bsp-doc-total" />
            </div>
          </div>
        </div>

        <div className="bsp-content">
          <p className="bsp-eyebrow">
            {firstName ? `${tl("Welcome")}, ${firstName}!` : `${tl("Welcome")}!`}
          </p>
          <h2 id="bsp-title" className="bsp-title">{tl("Set up your brand")}</h2>
          <p className="bsp-text">
            {tl("Add your logo, colours and bank details so every invoice, receipt and label looks like your business.")}
          </p>

          <ul className="bsp-steps">
            <li><span className="bsp-step-icon"><ImageIcon size={16} /></span>{tl("Logo")}</li>
            <li><span className="bsp-step-icon"><Palette size={16} /></span>{tl("Brand colours")}</li>
            <li><span className="bsp-step-icon"><Landmark size={16} /></span>{tl("Bank details")}</li>
          </ul>

          <button className="bsp-primary" onClick={setUpBrand} autoFocus>
            <Sparkles size={16} />
            {tl("Set up my brand")}
          </button>
          <button className="bsp-later" onClick={close}>
            {tl("Maybe later")}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BrandSetupPrompt;

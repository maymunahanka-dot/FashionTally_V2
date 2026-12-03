import { useState } from "react";
import { ArrowLeft, Mail, Phone, Package, Pencil, Trash2, MapPin, StickyNote } from "lucide-react";
import {
  ClientOverview,
  ClientMeasurements,
  ClientDesigns,
  ClientInvoice,
  ClientOrders,
} from "./tabs";
import "./ClientDetailsPanel.css";

import { useTranslation } from "react-i18next";
import { t as tx } from "../../i18n";

import { tl } from "../../i18n";

import { dateLocale } from "../../i18n";


const ClientDetailsPanel = ({
  client,
  onClose,
  onEditClient,
  onDeleteClient,
  deleting = false,
  onOpenAddDesign,
  onDesignClick,
  onCreateInvoice,
  onViewInvoice,
  onCreateOrder,
  onViewOrder,
}) => {
  const { t: tx } = useTranslation();
  const [activeTab, setActiveTab] = useState("Overview");

  const tabs = ["Overview", "Measurements", "Designs", "Invoice", "Orders"];

  if (!client) return null;

  const formatDate = (date) => {
    if (!date) return "No orders yet";
    return date.toLocaleDateString(dateLocale("en-US"), {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case "Overview":
        return <ClientOverview client={client} />;
      case "Measurements":
        return <ClientMeasurements client={client} />;
      case "Designs":
        return (
          <ClientDesigns
            client={client}
            onOpenAddDesign={onOpenAddDesign}
            onDesignClick={onDesignClick}
          />
        );
      case "Invoice":
        return (
          <ClientInvoice
            client={client}
            onCreateInvoice={onCreateInvoice}
            onViewInvoice={onViewInvoice}
          />
        );
      case "Orders":
        return (
          <ClientOrders
            client={client}
            onCreateOrder={onCreateOrder}
            onViewOrder={onViewOrder}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="client_details_panel_content">
      {/* Header */}
      <div className="client_details_header">
        <button className="client_details_back_btn" onClick={onClose}>
          <ArrowLeft size={20} />
        </button>
        <button
          className="client_details_edit_btn"
          onClick={() => onEditClient && onEditClient(client)}
          title={tx("auto.editClient_f618")}
        >
          <Pencil size={16} />
          {tx("auto.edit_5301")}
        </button>
        {onDeleteClient && (
          <button
            className="client_details_edit_btn client_details_delete_btn"
            onClick={() => onDeleteClient(client)}
            disabled={deleting}
            title={tx("auto.deleteClient_c1d0")}
          >
            <Trash2 size={16} />
            {tx("auto.delete_c1d5")}
          </button>
        )}
      </div>

      {/* Client Info Card */}
      <div className="client_details_info_card">
        <div className="client_details_avatar">
          <img
            src={`https://ui-avatars.com/api/?name=${encodeURIComponent(
              client.name
            )}&background=16988d&color=fff&size=80`}
            alt={client.name}
            className="client_details_avatar_img"
          />
        </div>

        <div className="client_details_info">
          <div className="client_details_name_section">
            <h2 className="client_details_name">{tl(client.name)}</h2>
            <span
              className={`client_details_status_badge ${
                client.status === "Active" ? "active" : "inactive"
              }`}
            >
              {tl(client.status)}
            </span>
          </div>

          <div className="client_details_contact">
            <div className="client_details_contact_item">
              <Mail size={16} className="client_details_contact_icon" />
              <span className="client_details_contact_text">
                {tl(client.email)}
              </span>
            </div>
            <div className="client_details_contact_item">
              <Phone size={16} className="client_details_contact_icon" />
              <span className="client_details_contact_text">
                {tl(client.phone)}
              </span>
            </div>
            <div className="client_details_contact_item">
              <Package size={16} className="client_details_contact_icon" />
              <span className="client_details_contact_text">
                {tx("auto.lastOrder_cc82")}{" "}{tl(formatDate(client.lastOrder))}
              </span>
            </div>
            {client.address ? (
              <div className="client_details_contact_item">
                <MapPin size={16} className="client_details_contact_icon" />
                <span className="client_details_contact_text">{client.address}</span>
              </div>
            ) : null}
            {client.notes ? (
              <div className="client_details_contact_item" style={{ alignItems: "flex-start" }}>
                <StickyNote size={16} className="client_details_contact_icon" style={{ flexShrink: 0, marginTop: 2 }} />
                <span className="client_details_contact_text" style={{ whiteSpace: "pre-line" }}>{client.notes}</span>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="client_details_tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={`client_details_tab ${
              activeTab === tab ? "active" : ""
            }`}
            onClick={() => setActiveTab(tab)}
          >
            {tl(tab)}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="client_details_content">{tl(renderTabContent())}</div>
    </div>
  );
};

export default ClientDetailsPanel;

import { useState, useEffect, useContext } from "react";
import toast from "react-hot-toast";
import { Search, Filter, Plus, Upload, Phone, Mail, ChevronRight, ArrowUpDown } from "lucide-react";
import ImportWizard from "../../../../components/BulkImport/ImportWizard";
import NewAuthContext from "../../../../contexts/NewAuthContext";
import SlideInMenu from "../../../../components/SlideInMenu";
import ClientDetailsPanel from "../../../../pannel_pages/ClientDetailsPanel";
import AddClientPanel from "../../../../pannel_pages/AddClientPanel";
import AddDesignPanel from "../../../../pannel_pages/AddDesignPanel/AddDesignPanel";
import DesignDetailsPanel from "../../../../pannel_pages/DesignDetailsPanel/DesignDetailsPanel";
import CreateInvoicePanel from "../../../../pannel_pages/CreateInvoicePanel/CreateInvoicePanel";
import InvoiceViewPanel from "../../../../pannel_pages/InvoiceViewPanel/InvoiceViewPanel";
import NewOrderPanel from "../../../../pannel_pages/NewOrderPanel";
import OrderDetailsPanel from "../../../../pannel_pages/OrderDetailsPanel/OrderDetailsPanel";
import Button from "../../../../components/button/Button";
import { useSavedSort } from "../../../../components/SortByButton/SortByButton";
import "./ClientsManagement.css";

import { useTranslation } from "react-i18next";
import { t as tx } from "../../../../i18n";

import { tl } from "../../../../i18n";

import { dateLocale } from "../../../../i18n";


const ClientsManagement = () => {
  const { t: tx } = useTranslation();
  const [searchTerm, setSearchTerm] = useState("");
  const [showFilter, setShowFilter] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");
  const [sortBy, setSortBy] = useSavedSort("ft.sort.clients");
  const [showSort, setShowSort] = useState(false);
  const [showClientDetails, setShowClientDetails] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [showAddClient, setShowAddClient] = useState(false);
  const [showImport, setShowImport] = useState(false); // bulk import from CSV / Excel
  const [editingClient, setEditingClient] = useState(null);
  const [showAddDesign, setShowAddDesign] = useState(false);
  const [showDesignDetails, setShowDesignDetails] = useState(false);
  const [selectedDesign, setSelectedDesign] = useState(null);
  const [showCreateInvoice, setShowCreateInvoice] = useState(false);
  const [showViewInvoice, setShowViewInvoice] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showNewOrder, setShowNewOrder] = useState(false);
  const [showOrderDetails, setShowOrderDetails] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);

  const { user } = useContext(NewAuthContext);

  const refreshClients = async () => {
    if (!user?.email) return;
    try {
      const token = localStorage.getItem("authToken");
      const res = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/client/list`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (data.success) {
        setClients(data.data.map((c) => ({
          ...c,
          id: c.id || c._id,
          createdAt: c.createdAt ? new Date(c.createdAt) : new Date(),
          updatedAt: c.updatedAt ? new Date(c.updatedAt) : new Date(),
          lastOrder: c.lastOrder ? new Date(c.lastOrder) : null,
        })));
      }
    } catch (error) {
      console.error("Error refreshing clients:", error);
    }
  };

  // Fetch clients from backend
  useEffect(() => {
    if (!user?.email) {
      setLoading(false);
      setClients([]);
      return;
    }

    const fetchClients = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem("authToken");
        const res = await fetch(
          `${import.meta.env.VITE_BACKEND_URL}/api/client/list`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const data = await res.json();
        if (data.success) {
          const clientsData = data.data.map((c) => ({
            ...c,
            id: c.id || c._id,
            createdAt: c.createdAt ? new Date(c.createdAt) : new Date(),
            updatedAt: c.updatedAt ? new Date(c.updatedAt) : new Date(),
            lastOrder: c.lastOrder ? new Date(c.lastOrder) : null,
          }));
          setClients(clientsData);
        }
      } catch (error) {
        console.error("Error fetching clients:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchClients();
  }, [user?.email]);

  const toTime = (value) => {
    if (!value) return 0;
    const date = value instanceof Date ? value : new Date(value);
    const time = date.getTime();
    return Number.isNaN(time) ? 0 : time;
  };

  // Filter, search, then sort
  const filteredClients = clients
    .filter((client) => {
      const haystack = [client.name, client.phone, client.email]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const matchesSearch = haystack.includes(searchTerm.toLowerCase());

      const matchesFilter =
        filterStatus === "all" ||
        (filterStatus === "active" && client.status === "Active") ||
        (filterStatus === "inactive" && client.status === "Inactive");

      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => {
      if (sortBy === "name-asc" || sortBy === "name-desc") {
        const nameA = (a.name || "").toLowerCase();
        const nameB = (b.name || "").toLowerCase();
        const compared = nameA.localeCompare(nameB);
        return sortBy === "name-asc" ? compared : -compared;
      }

      if (sortBy === "last-order") {
        const orderA = toTime(a.lastOrder);
        const orderB = toTime(b.lastOrder);
        if (orderA === 0 && orderB === 0) return toTime(b.createdAt) - toTime(a.createdAt);
        if (orderA === 0) return 1;
        if (orderB === 0) return -1;
        return orderB - orderA;
      }

      const createdDiff = toTime(b.createdAt) - toTime(a.createdAt);
      return sortBy === "oldest" ? -createdDiff : createdDiff;
    });

  const handleClientClick = (client) => {
    setSelectedClient(client);
    setShowClientDetails(true);
  };

  const handleCloseClientDetails = () => {
    setShowClientDetails(false);
    setSelectedClient(null);
  };

  // Delete a client after a confirmation (their orders, invoices and designs are kept)
  const [deletingClient, setDeletingClient] = useState(false);
  const handleDeleteClient = async (client) => {
    if (!client?.id || deletingClient) return;
    if (!window.confirm(tx("auto.deleteClientConfirm_c1d3", { name: client.name || client.email || "" }))) return;
    try {
      setDeletingClient(true);
      const token = localStorage.getItem("authToken");
      const res = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/client/delete/${encodeURIComponent(client.id)}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || tx("auto.failedToDeleteClient_c1d4"));
      setClients((prev) => prev.filter((c) => c.id !== client.id));
      handleCloseClientDetails();
      toast.success(tx("auto.clientDeleted_c1d2"));
    } catch (error) {
      console.error("Error deleting client:", error);
      toast.error(error.message || tx("auto.failedToDeleteClient_c1d4"));
    } finally {
      setDeletingClient(false);
    }
  };

  const handleEditClient = (client) => {
    setEditingClient(client);
    setShowClientDetails(false);
    setShowAddClient(true);
  };

  // Design panel handlers
  const handleOpenAddDesign = (client) => {
    setSelectedClient(client);
    setShowClientDetails(false); // Close client details
    setShowAddDesign(true); // Open design panel
  };

  const handleCloseAddDesign = () => {
    setShowAddDesign(false);
    setSelectedDesign(null);
  };

  const handleDesignClick = (design) => {
    setSelectedDesign(design);
    setShowClientDetails(false); // Close client details
    setShowDesignDetails(true); // Open design details
  };

  const handleCloseDesignDetails = () => {
    setShowDesignDetails(false);
    setSelectedDesign(null);
  };

  // Invoice panel handlers
  const handleCreateInvoice = (client) => {
    setSelectedClient(client);
    setShowClientDetails(false); // Close client details
    setShowCreateInvoice(true); // Open create invoice panel
  };

  const handleCloseCreateInvoice = () => {
    setShowCreateInvoice(false);
  };

  const handleViewInvoice = (invoice) => {
    setSelectedInvoice(invoice);
    setShowClientDetails(false); // Close client details
    setShowViewInvoice(true); // Open invoice view panel
  };

  const handleCloseViewInvoice = () => {
    setShowViewInvoice(false);
    setSelectedInvoice(null);
  };

  // Order panel handlers
  const handleCreateOrder = (client) => {
    setSelectedClient(client);
    setShowClientDetails(false); // Close client details
    setShowNewOrder(true); // Open new order panel
  };

  const handleCloseNewOrder = () => {
    setShowNewOrder(false);
  };

  const handleViewOrder = (order) => {
    setSelectedOrder(order);
    setShowClientDetails(false); // Close client details
    setShowOrderDetails(true); // Open order details panel
  };

  const handleCloseOrderDetails = () => {
    setShowOrderDetails(false);
    setSelectedOrder(null);
  };

  const formatDate = (date) => {
    if (!date) return "No orders yet";
    return date.toLocaleDateString(dateLocale("en-US"), {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // Show loading state
  if (loading) {
    return (
      <div className="clients-management">
        <div className="clients-header">
          <h1 className="clients-title">{tx("auto.yourClientInformationHub_4bd0")}</h1>
        </div>
        <div className="clients-controls">
          <div className="search-section">
            <div className="search-input-containerr">
              <Search className="search-icon" size={20} />
              <input
                type="text"
                placeholder={tx("auto.searchClientsByNamePhone_9984")}
                className="search-input"
                disabled
              />
            </div>
          </div>
          <Button
            variant="primary"
            size="medium"
            icon={<Plus size={20} />}
            iconPosition="left"
            disabled
            className="add-client-btn"
          >
            <span className="add-client-text">{tx("auto.addClient_d2ba")}</span>
          </Button>
        </div>
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>{tx("auto.loadingClients_48a2")}</p>
        </div>
      </div>
    );
  }

  // Show login message if user is not authenticated
  if (!user) {
    return (
      <div className="clients-management">
        <div className="clients-header">
          <h1 className="clients-title">{tx("auto.yourClientInformationHub_4bd0")}</h1>
        </div>
        <div className="no-clients">
          <p>{tx("auto.pleaseLogInToView_929c")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="clients-management">
      {showImport && (
        <ImportWizard type="clients" existing={clients} clients={clients} onClose={() => setShowImport(false)} onDone={refreshClients} />
      )}
      {/* Header */}
      <div className="clients-header">
        <h1 className="clients-title">{tx("auto.yourClientInformationHub_4bd0")}</h1>
        {/* Phones: Import and Add client sit next to the title, icons only */}
        <div className="biw_title_actions">
          <button type="button" className="biw_title_btn" onClick={() => setShowImport(true)} title="Import from CSV or Excel" aria-label="Import clients">
            <Upload size={18} />
          </button>
          <button type="button" className="biw_title_btn is-primary" onClick={() => setShowAddClient(true)} title={tx("auto.addClient_d2ba")} aria-label={tx("auto.addClient_d2ba")}>
            <Plus size={20} />
          </button>
        </div>
      </div>

      {/* Search and Add Client Section */}
      <div className="clients-controls">
        <div className="search-sort-row">
        <div className="search-section">
          <div className="search-input-containerr">
            <Search className="search-icon" size={20} />
            <input
              type="text"
              placeholder={tx("auto.searchClientsByNamePhone_9984")}
              className="search-input"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <button
              className="ffilter-btn-inside"
              onClick={() => setShowFilter(!showFilter)}
            >
              <Filter size={20} />
            </button>
          </div>

          {/* Filter Dropdown */}
          {showFilter && (
            <div className="ffilter-dropdown">
              <div className="ffilter-option">
                <input
                  type="radio"
                  id="all"
                  name="filter"
                  value="all"
                  checked={filterStatus === "all"}
                  onChange={(e) => {
                    setFilterStatus(e.target.value);
                    setShowFilter(false);
                  }}
                />
                <label htmlFor="all">{tx("auto.allClients_6318")}</label>
              </div>
              <div className="ffilter-option">
                <input
                  type="radio"
                  id="active"
                  name="filter"
                  value="active"
                  checked={filterStatus === "active"}
                  onChange={(e) => {
                    setFilterStatus(e.target.value);
                    setShowFilter(false);
                  }}
                />
                <label htmlFor="active">{tx("auto.active_a733")}</label>
              </div>
              <div className="ffilter-option">
                <input
                  type="radio"
                  id="inactive"
                  name="filter"
                  value="inactive"
                  checked={filterStatus === "inactive"}
                  onChange={(e) => {
                    setFilterStatus(e.target.value);
                    setShowFilter(false);
                  }}
                />
                <label htmlFor="inactive">{tx("auto.inactive_09af")}</label>
              </div>
            </div>
          )}
        </div>

        <div className="clients-sort">
          <Button
            variant="outline"
            size="medium"
            icon={<ArrowUpDown size={18} />}
            iconPosition="left"
            active={showSort}
            onClick={() => {
              setShowSort((open) => !open);
              setShowFilter(false);
            }}
            className="sort-by-btn"
            aria-label="Sort by"
          >
            {tx("auto.sortBy_a2a5")}
          </Button>
          {showSort && (
            <div className="sort-dropdown" role="menu">
              {[
                { value: "newest", label: "Newest" },
                { value: "oldest", label: "Oldest" },
                { value: "name-asc", label: "Name (A–Z)" },
                { value: "name-desc", label: "Name (Z–A)" },
                { value: "last-order", label: "Last order" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={sortBy === option.value}
                  className={`sort-option${sortBy === option.value ? " active" : ""}`}
                  onClick={() => {
                    setSortBy(option.value);
                    setShowSort(false);
                  }}
                >
                  {tl(option.label)}
                </button>
              ))}
            </div>
          )}
        </div>
        </div>

        <button type="button" className="biw_open_btn biw_desktop_only" onClick={() => setShowImport(true)} title="Import from CSV or Excel">
            <Upload size={18} />
            <span>Import</span>
          </button>

        <Button
          variant="primary"
          size="medium"
          icon={<Plus size={20} />}
          iconPosition="left"
          onClick={() => setShowAddClient(true)}
          className="add-client-btn"
        >
          <span className="add-client-text">{tx("auto.addClient_d2ba")}</span>
        </Button>

      </div>

      {/* Add / Edit Client Panel */}
      <SlideInMenu
        isShow={showAddClient}
        onClose={() => { setShowAddClient(false); setEditingClient(null); }}
        position="rightt"
        width="480px"
      >
        <AddClientPanel
          onClose={() => { setShowAddClient(false); setEditingClient(null); }}
          editMode={!!editingClient}
          clientData={editingClient}
          onSuccess={refreshClients}
        />
      </SlideInMenu>

      {/* Client Details Panel */}
      <SlideInMenu
        isShow={showClientDetails}
        onClose={handleCloseClientDetails}
        position="rightt"
        width="500px"
      >
        <ClientDetailsPanel
          client={selectedClient}
          onClose={handleCloseClientDetails}
          onEditClient={handleEditClient}
          onDeleteClient={handleDeleteClient}
          deleting={deletingClient}
          onOpenAddDesign={handleOpenAddDesign}
          onDesignClick={handleDesignClick}
          onCreateInvoice={handleCreateInvoice}
          onViewInvoice={handleViewInvoice}
          onCreateOrder={handleCreateOrder}
          onViewOrder={handleViewOrder}
        />
      </SlideInMenu>

      {/* Add Design Panel */}
      <SlideInMenu
        isShow={showAddDesign}
        onClose={handleCloseAddDesign}
        position="rightt"
        width="500px"
      >
        <AddDesignPanel
          isOpen={showAddDesign}
          onClose={handleCloseAddDesign}
          onSubmit={handleCloseAddDesign}
          editMode={false}
          initialData={{
            clientId: selectedClient?.id,
            clientName: selectedClient?.name,
          }}
        />
      </SlideInMenu>

      {/* Design Details Panel */}
      <SlideInMenu
        isShow={showDesignDetails}
        onClose={handleCloseDesignDetails}
        position="rightt"
        width="500px"
      >
        <DesignDetailsPanel
          design={selectedDesign}
          onClose={handleCloseDesignDetails}
        />
      </SlideInMenu>

      {/* Create Invoice Panel */}
      <SlideInMenu
        isShow={showCreateInvoice}
        onClose={handleCloseCreateInvoice}
        position="rightt"
        width="500px"
      >
        <CreateInvoicePanel
          isOpen={showCreateInvoice}
          onClose={handleCloseCreateInvoice}
          selectedInvoice={{
            clientName: selectedClient?.name,
            clientEmail: selectedClient?.email,
            clientPhone: selectedClient?.phone,
            clientAddress: selectedClient?.address,
          }}
          isEditMode={false}
        />
      </SlideInMenu>

      {/* Invoice View Panel */}
      <SlideInMenu
        isShow={showViewInvoice}
        onClose={handleCloseViewInvoice}
        position="rightt"
        width="500px"
      >
        <InvoiceViewPanel
          invoice={selectedInvoice}
          onClose={handleCloseViewInvoice}
        />
      </SlideInMenu>

      {/* New Order Panel */}
      <SlideInMenu
        isShow={showNewOrder}
        onClose={handleCloseNewOrder}
        position="rightt"
        width="500px"
      >
        <NewOrderPanel
          isOpen={showNewOrder}
          onClose={handleCloseNewOrder}
          editMode={false}
          initialData={{
            clientId: selectedClient?.id,
            clientName: selectedClient?.name,
            clientEmail: selectedClient?.email,
            clientPhone: selectedClient?.phone,
          }}
        />
      </SlideInMenu>

      {/* Order Details Panel */}
      <SlideInMenu
        isShow={showOrderDetails}
        onClose={handleCloseOrderDetails}
        position="rightt"
        width="500px"
      >
        <OrderDetailsPanel
          order={selectedOrder}
          onClose={handleCloseOrderDetails}
          onEdit={(order) => {
            setSelectedOrder(order);
            setShowOrderDetails(false);
            setShowNewOrder(true);
          }}
        />
      </SlideInMenu>

      {/* Clients Grid */}
      <div className="clients-grid">
        {filteredClients.map((client) => (
          <div
            key={client.id}
            className="client-card"
            onClick={() => handleClientClick(client)}
          >
            <div className="client-main-content">
              <div className="client-header">
                <div
                  className={`client-status-dot ${
                    client.status === "Active" ? "active" : "inactive"
                  }`}
                ></div>
                <h3 className="client-name">{tl(client.name)}</h3>
              </div>

              <div className="client-contact">
                <div className="contact-item">
                  <Phone className="contact-icon" size={16} />
                  <span className="contact-text">{tl(client.phone)}</span>
                </div>
                <div className="contact-item">
                  <Mail className="contact-icon" size={16} />
                  <span className="contact-text">{tl(client.email)}</span>
                </div>
              </div>
            </div>

            <div className="client-sidebar">
              <div className="last-order">
                <span className="last-order-label">{tx("auto.lastOrder_cc82")}</span>
                <span className="last-order-date">
                  {tl(formatDate(client.lastOrder))}
                </span>
              </div>
              <button
                className="client-arrow"
                onClick={(e) => {
                  e.stopPropagation();
                  handleClientClick(client);
                }}
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredClients.length === 0 && !loading && (
        <div className="no-clients">
          <p>
            {tl(searchTerm || filterStatus !== "all"
              ? tx("auto.noClientsFoundMatchingYour_0373")
              : tx("auto.noClientsYetAddYour_2931"))}
          </p>
        </div>
      )}
    </div>
  );
};

export default ClientsManagement;

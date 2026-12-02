import { useState, useContext, useEffect } from "react";
import { X, Calendar, ExternalLink } from "lucide-react";
import NewAuthContext from "../../contexts/NewAuthContext";
import Button from "../../components/button/Button";
import Input from "../../components/Input/Input";
import { useTheme } from "../../contexts/ThemeContext";
import "./ScheduleAppointmentPanel.css";
import { addToCalendar, isAppleDevice } from "../../utils/calendarLinks";

import { useTranslation } from "react-i18next";
import { t as tx } from "../../i18n";

const ScheduleAppointmentPanel = ({ onClose, onSubmit, editingAppointment, editMode, onSuccess }) => {
  const { t: tx } = useTranslation();
  const { isDark } = useTheme();
  const { user } = useContext(NewAuthContext);
  const [loading, setLoading] = useState(false);
  const [blockedDays, setBlockedDays] = useState({ blockWeekends: false, dates: [] });
  const [dateError, setDateError] = useState("");
  const [showCalendarDialog, setShowCalendarDialog] = useState(false);
  const [savedAppointmentData, setSavedAppointmentData] = useState(null);

  const [formData, setFormData] = useState({
    appointmentTitle: editingAppointment?.title || "",
    clientName: editingAppointment?.client || "",
    date: editingAppointment?.date || "",
    time: editingAppointment?.time || "10:30 AM",
    duration: editingAppointment?.duration || "1hr",
    appointmentType: editingAppointment?.purpose || "Design Review",
    location: editingAppointment?.location || "Shop",
    phone: editingAppointment?.phone || "",
    email: editingAppointment?.email || "",
    notes: editingAppointment?.notes || "",
    automaticReminders: true,
  });

  const timeOptions = [
    "9:00 AM",
    "9:30 AM",
    "10:00 AM",
    "10:30 AM",
    "11:00 AM",
    "11:30 AM",
    "12:00 PM",
    "12:30 PM",
    "1:00 PM",
    "1:30 PM",
    "2:00 PM",
    "2:30 PM",
    "3:00 PM",
    "3:30 PM",
    "4:00 PM",
    "4:30 PM",
    "5:00 PM",
    "5:30 PM",
  ];

  const durationOptions = ["30min", "1hr", "1.5hr", "2hr", "2.5hr", "3hr"];

  const appointmentTypeOptions = [
    "Design Review",
    "Fitting Session",
    "Design Consultation",
    "Measurement Session",
    "Final Fitting",
    "Delivery",
  ];

  const locationOptions = ["Shop", "Client Location", "Video Call"];

  useEffect(() => {
    const loadBlockedDays = async () => {
      try {
        const token = localStorage.getItem("authToken");
        const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/appointment/blocked-days`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success) setBlockedDays(data.data || { blockWeekends: false, dates: [] });
      } catch {
        // Saving still checks blocked days on the server.
      }
    };
    if (user?.email) loadBlockedDays();
  }, [user?.email]);

  const blockedMessage = (date) => {
    if (!date) return "";
    if (blockedDays.dates?.includes(date)) return "That day is blocked. Choose another date.";
    if (blockedDays.blockWeekends) {
      const [year, month, day] = date.split("-").map(Number);
      const weekday = new Date(year, month - 1, day).getDay();
      if (weekday === 0 || weekday === 6) return "Weekends are blocked. Choose a weekday.";
    }
    return "";
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!user?.email) {
      alert(tx("auto.userNotAuthenticated_dc86"));
      return;
    }

    if (!formData.appointmentTitle || !formData.date || !formData.time) {
      alert(tx("auto.pleaseFillInAllRequired_47aa"));
      return;
    }

    const blocked = blockedMessage(formData.date);
    if (blocked) {
      setDateError(blocked);
      return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem("authToken");
      const appointmentPayload = {
        clientName: formData.clientName || "Unknown Client",
        date: formData.date,
        time: formData.time,
        purpose: formData.appointmentType,
        appointmentType: formData.appointmentType,
        duration: formData.duration,
        status: "Scheduled",
        notes: formData.notes,
        location: formData.location,
        phone: formData.phone,
        email: formData.email,
      };

      let res;
      if (editMode && editingAppointment?.id) {
        res = await fetch(
          `${import.meta.env.VITE_BACKEND_URL}/api/appointment/edit/${editingAppointment.id}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify(appointmentPayload),
          }
        );
      } else {
        res = await fetch(
          `${import.meta.env.VITE_BACKEND_URL}/api/appointment/create`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify(appointmentPayload),
          }
        );
      }

      const result = await res.json();
      if (!result.success) throw new Error(result.error || "Failed to save appointment");

      onSuccess && onSuccess();

      // Store appointment data for Google Calendar
      setSavedAppointmentData({
        ...appointmentPayload,
        appointmentTitle: formData.appointmentTitle,
      });

      // Show Google Calendar dialog
      setShowCalendarDialog(true);

      if (onSubmit) {
        onSubmit(appointmentPayload);
      }
    } catch (error) {
      console.error("Error saving appointment:", error);
      alert(error.message || tx("auto.failedToSaveAppointmentPlease_7e7c"));
    } finally {
      setLoading(false);
    }
  };

  const appleCalendar = isAppleDevice();

  const handleUpdateGoogleCalendar = () => {
    if (savedAppointmentData) {
      // Convert time to 24-hour format for Google Calendar
      // "2:30 PM" → "14:30" (the hour used to become a number for PM times and crash here)
      const convertTo24Hour = (time12h) => {
        const m = String(time12h || "").trim().match(/^(\d{1,2}):(\d{2})\s*([AaPp][Mm])?$/);
        if (!m) return "10:00";
        let hours = Number(m[1]) % 12;
        if (/pm/i.test(m[3] || "")) hours += 12;
        if (!m[3]) hours = Number(m[1]); // already 24-hour
        return `${String(hours).padStart(2, "0")}:${m[2]}`;
      };

      // Convert duration to minutes
      const getDurationInMinutes = (duration) => {
        if (duration.includes("30min")) return 30;
        if (duration.includes("1.5hr")) return 90;
        if (duration.includes("2.5hr")) return 150;
        if (duration.includes("2hr")) return 120;
        if (duration.includes("3hr")) return 180;
        return 60; // default 1hr
      };

      const startTime24 = convertTo24Hour(savedAppointmentData.time);
      const startDate = new Date(
        `${String(savedAppointmentData.date || "").slice(0, 10)}T${startTime24}:00`
      );
      const durationMinutes = getDurationInMinutes(
        savedAppointmentData.duration
      );
      const endDate = new Date(startDate.getTime() + durationMinutes * 60000);

      // iPhone, iPad and Mac → Apple Calendar (.ics); Windows, Android → Google Calendar
      if (isNaN(startDate.getTime())) {
        console.error("Calendar: invalid appointment date/time", savedAppointmentData.date, savedAppointmentData.time);
      } else try {
      addToCalendar({
        title: `${savedAppointmentData.appointmentTitle || savedAppointmentData.purpose} - ${savedAppointmentData.clientName}`,
        start: startDate,
        end: endDate,
        details: `Client: ${savedAppointmentData.clientName}
Purpose: ${savedAppointmentData.purpose}
Duration: ${
          savedAppointmentData.duration
        }
Phone: ${savedAppointmentData.phone || "Not provided"}
Email: ${
          savedAppointmentData.email || "Not provided"
        }
Notes: ${savedAppointmentData.notes || "No additional notes"}`,
        location: savedAppointmentData.location,
      });
      } catch (error) {
        console.error("Calendar: could not open", error);
      }
    }

    setShowCalendarDialog(false);
    setSavedAppointmentData(null);
    onClose();
  };

  const handleCancelCalendarUpdate = () => {
    setShowCalendarDialog(false);
    setSavedAppointmentData(null);
    onClose();
  };

  return (
    <div
      className={`schedule_appointment_panel ${
        isDark ? "dark-theme" : "light-theme"
      }`}
    >
      {/* Header */}
      <div className="schedule_panel_header">
        <button className="schedule_close_btn" onClick={onClose}>
          <X size={20} />
        </button>
        <h2 className="schedule_panel_title">{tx("auto.addSchedule_6c15")}</h2>
      </div>

      {/* Form */}
      <form className="schedule_form" onSubmit={handleSubmit}>
        {/* Appointment Title */}
        <div className="schedule_form_group">
          <Input
            type="text"
            label={tx("auto.appointmentTitle_b4d3")}
            placeholder={tx("auto.eGFittingSessionDesign_e8f2")}
            value={formData.appointmentTitle}
            onChange={(e) =>
              handleInputChange("appointmentTitle", e.target.value)
            }
            required
            variant="rounded"
          />
        </div>

        {/* Client Name */}
        <div className="schedule_form_group">
          <Input
            type="text"
            label={tx("auto.clientName_130c")}
            placeholder={tx("auto.aishaLawal_79c3")}
            value={formData.clientName}
            onChange={(e) => handleInputChange("clientName", e.target.value)}
            variant="rounded"
          />
        </div>

        {/* Date and Time Row */}
        <div className="schedule_form_row">
          <div className="schedule_form_group">
            <Input
              type="date"
              label={tx("auto.date_d36f")}
              value={formData.date}
              onChange={(e) => {
                handleInputChange("date", e.target.value);
                setDateError(blockedMessage(e.target.value));
              }}
              required
              variant="rounded"
              error={dateError}
            />
          </div>

          <div className="schedule_form_group">
            <Input
              type="select"
              label={tx("auto.time_e29b")}
              value={formData.time}
              onChange={(e) => handleInputChange("time", e.target.value)}
              options={timeOptions}
              required
              variant="rounded"
            />
          </div>
        </div>

        {/* Duration and Appointment Type Row */}
        <div className="schedule_form_row">
          <div className="schedule_form_group">
            <Input
              type="select"
              label={tx("auto.duration_1370")}
              value={formData.duration}
              onChange={(e) => handleInputChange("duration", e.target.value)}
              options={durationOptions}
              variant="rounded"
            />
          </div>

          <div className="schedule_form_group">
            <Input
              type="select"
              label={tx("auto.appointmentType_d60f")}
              value={formData.appointmentType}
              onChange={(e) =>
                handleInputChange("appointmentType", e.target.value)
              }
              options={appointmentTypeOptions}
              variant="rounded"
            />
          </div>
        </div>

        {/* Location */}
        <div className="schedule_form_group">
          <Input
            type="select"
            label={tx("auto.location_d219")}
            value={formData.location}
            onChange={(e) => handleInputChange("location", e.target.value)}
            options={locationOptions}
            variant="rounded"
          />
        </div>

        {/* Phone and Email Row */}
        <div className="schedule_form_row">
          <div className="schedule_form_group">
            <Input
              type="tel"
              label={tx("auto.phoneOptional_93d2")}
              placeholder="+234 800 000 0000"
              value={formData.phone}
              onChange={(e) => handleInputChange("phone", e.target.value)}
              variant="rounded"
            />
          </div>

          <div className="schedule_form_group">
            <Input
              type="email"
              label={tx("auto.emailOptional_96d4")}
              placeholder="aisha.lawal@example.com"
              value={formData.email}
              onChange={(e) => handleInputChange("email", e.target.value)}
              variant="rounded"
            />
          </div>
        </div>

        {/* Notes */}
        <div className="schedule_form_group">
          <Input
            type="textarea"
            label={tx("auto.notesOptional_2fd5")}
            placeholder={tx("auto.addAnyAdditionalDetailsAbout_213f")}
            rows={4}
            value={formData.notes}
            onChange={(e) => handleInputChange("notes", e.target.value)}
            variant="rounded"
          />
        </div>

        {/* Automatic Reminders */}
        <div className="schedule_reminder_section">
          <div className="schedule_reminder_header">
            <div className="schedule_reminder_indicator">
              <div className="schedule_reminder_dot"></div>
            </div>
            <div className="schedule_reminder_content">
              <h4 className="schedule_reminder_title">{tx("auto.automaticReminders_5d01")}</h4>
              <p className="schedule_reminder_description">
                {tx("auto.remindersWillBeSent24_262b")}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="schedule_form_actions">
          <Button
            type="submit"
            variant="primary"
            size="large"
            className="schedule_create_btn"
            disabled={loading}
          >
            {loading
              ? tx("auto.saving_ae7e")
              : editMode
              ? tx("auto.updateAppointment_fb7d")
              : tx("auto.createAppointment_b786")}
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="large"
            className="schedule_invoice_btn"
            onClick={() => {
              // Handle create invoice logic
              console.log("Create invoice clicked");
            }}
          >
            {tx("auto.createInvoice_3281")}
          </Button>
        </div>
      </form>

      {/* Google Calendar Update Dialog */}
      {showCalendarDialog && (
        <div className="schedule_calendar_dialog_overlay">
          <div className="schedule_calendar_dialog">
            <div className="schedule_calendar_dialog_header">
              <div className="schedule_calendar_dialog_title">
                <Calendar size={20} />
                <h3>{appleCalendar ? tx("auto.updateAppleCalendar_cal1") : tx("auto.updateGoogleCalendar_b3e3")}</h3>
              </div>
              <button
                className="schedule_calendar_close_btn"
                onClick={handleCancelCalendarUpdate}
              >
                <X size={16} />
              </button>
            </div>
            <div className="schedule_calendar_dialog_content">
              <p>
                {appleCalendar ? tx("auto.wouldYouLikeToAddApple_cal2") : tx("auto.wouldYouLikeToAdd_7485")}
              </p>
            </div>
            <div className="schedule_calendar_dialog_actions">
              <Button
                variant="secondary"
                size="medium"
                onClick={handleCancelCalendarUpdate}
              >
                {tx("auto.cancel_77df")}
              </Button>
              <Button
                variant="primary"
                size="medium"
                onClick={handleUpdateGoogleCalendar}
                icon={<ExternalLink size={16} />}
                iconPosition="left"
              >
                {tx("auto.updateCalendar_7401")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScheduleAppointmentPanel;

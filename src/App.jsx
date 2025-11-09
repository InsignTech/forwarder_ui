import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  createTheme,
  ThemeProvider,
  CssBaseline,
  Container,
  Box,
  Typography,
  TextField,
  Button,
  Modal,
  CircularProgress,
  Alert,
  Paper,
  AppBar,
  Toolbar,
  InputAdornment,
  TableContainer,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Chip,
  Select,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  useTheme,
  Pagination,
  InputLabel,
  FormControl,
  Autocomplete,
} from "@mui/material";

import { Info as InfoIcon } from "@mui/icons-material";

import {
  Logout as LogoutIcon,
  Add as AddIcon,
  Cancel as CancelIcon,
  LocalShipping as ShipIcon,
  Close as CloseIcon,
  Person as UserIcon,
  Lock as LockIcon,
  CheckCircle,
  HourglassEmpty,
  Cancel,
  DoneAll,
  AssignmentTurnedIn,
  Block,
} from "@mui/icons-material";
import axios from "axios";
import { toast, ToastContainer } from "react-toastify";
// --- CONFIGURATION AND API UTILITIES ---
// IMPORTANT: Update this URL to match your local Node.js backend endpoint
const API_BASE_URL = "https://apis.fleetq.insigntechsolutions.com/";
const MOCK_USER_ID = "forwarder-admin-user";

// API Functions
const apiFetch = async (url, options = {}) => {
  const defaultHeaders = {
    "Content-Type": "application/json",
  };
  // Implementing exponential backoff
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        ...options,
        headers: { ...defaultHeaders, ...options.headers },
      });
      if (!response.ok) {
        const errorBody = await response
          .json()
          .catch(() => ({ message: "Network error or unparseable response." }));
        throw new Error(
          errorBody.message || `HTTP error! Status: ${response.status}`
        );
      }
      return response.json();
    } catch (error) {
      if (attempt < 2) {
        // Wait 2^attempt seconds before retrying (1s, 2s)
        await new Promise((resolve) =>
          setTimeout(resolve, Math.pow(2, attempt) * 1000)
        );
      } else {
        throw error;
      }
    }
  }
};

const getLocationsWithRate = async (query = "") => {
  const params = new URLSearchParams();
  if (query) params.append("q", query);
  const url = `${API_BASE_URL}locations/app/get-location-with-rate${query ? `?${params.toString()}` : ""}`;
  return apiFetch(url);
};

/**
 * Fetches trips with pagination parameters.
 */

const loginUser = async (credentials) => {
  try {
    const response = await fetch(
      `https://apis.fleetq.insigntechsolutions.com/user/app/forwarder/login`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(credentials),
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || "Login failed");
    }

    const data = await response.json();
    return data;
  } catch (error) {
    throw new Error(error.message || "Login failed");
  }
};

const searchTrips = async (searchQuery) => {
  if (!searchQuery.trim()) return null;

  const params = new URLSearchParams({
    tripId: searchQuery,
    companyName: searchQuery,
  });

  const url = `${API_BASE_URL}tripbooking/app/search-tripbooking?${params.toString()}`;
  return apiFetch(url);
};

const fetchTrips = async ({ page = 1, limit = 10, status = "" } = {}) => {
  console.log("Fetching trips with params:", { page, limit, status });
  const params = new URLSearchParams({ page, limit });
  if (status) params.append("status", status);

  const url = `${API_BASE_URL}tripbooking/app/get-all-tripbooking?${params.toString()}`;
  return apiFetch(url);
};

const addTrip = async (tripData) =>
  apiFetch(`${API_BASE_URL}tripbooking`, {
    method: "POST",
    body: JSON.stringify(tripData),
  });

const cancelTrip = async (tripId,remarks) =>{
   const userData = JSON.parse(localStorage.getItem("userData") || "{}");
   const phoneNumber = userData.phoneNumber ? String(userData.phoneNumber) : prev.phoneNumber || "";
   if(!tripId){
     throw new Error("Trip ID is required for cancellation") }
   if(!phoneNumber){
     throw new Error("Phone number is required for cancellation")    }

  apiFetch(`${API_BASE_URL}tripbooking/cancel-trip-booking`, {
    method: "POST",
    body: JSON.stringify({ remarks, tripBookingId: tripId , phoneNumber}),
  });
}

// Utility for simple date formatting
const formatDate = (dateString) => {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

// Define a custom theme to ensure consistency
const theme = createTheme({
  palette: {
    primary: {
      main: "#4f46e5", // Tailwind indigo-600 equivalent
    },
    secondary: {
      main: "#f43f5e", // Tailwind red-500 equivalent
    },
    background: {
      default: "#f9fafb", // Gray-50
      paper: "#ffffff",
    },
  },
  components: {
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 12,
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          borderRadius: 12,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 16,
        },
      },
    },
    // Set default font family (Inter is a good modern choice)
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          fontFamily: "'Inter', sans-serif",
        },
      },
    },
  },
});

// --- LOGIN SCREEN COMPONENT ---

const LoginScreen = ({ onLogin, loading: initialLoading }) => {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(initialLoading);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // send phoneNumber + password to API
      const resp = await loginUser({ phoneNumber, password });
      // API returns shape: { success, message, code, data: { token, user } }
      const token = resp?.data?.token;
      const user = resp?.data?.user;

      if (token) localStorage.setItem("authToken", token);
      if (user) localStorage.setItem("userData", JSON.stringify(user));

      onLogin({ token, user });
    } catch (err) {
      setError(err.message || "Invalid phone number or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "background.default",
        p: 2,
      }}
    >
      <Paper
        elevation={10}
        sx={{
          width: "100%",
          maxWidth: 380,
          p: 4,
          display: "flex",
          flexDirection: "column",
          gap: 3,
        }}
      >
        <Box sx={{ textAlign: "center" }}>
          <ShipIcon sx={{ fontSize: 48, color: "primary.main", mb: 1 }} />
          <Typography variant="h5" component="h2" fontWeight="bold">
            Forwarder Login
          </Typography>
          <Typography variant="subtitle2" color="text.secondary">
            Container Management Panel
          </Typography>
        </Box>

        {error && <Alert severity="error">{error}</Alert>}

        {loading && (
          <Alert
            severity="info"
            icon={<CircularProgress size={20} color="inherit" />}
            sx={{ alignItems: "center" }}
          >
            Authenticating...
          </Alert>
        )}

        <Box
          component="form"
          onSubmit={handleLogin}
          sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
          <TextField
            label="Phone Number"
            variant="outlined"
            type="tel"
            required
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            disabled={loading}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <UserIcon color="action" />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            label="Password"
            variant="outlined"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <LockIcon color="action" />
                </InputAdornment>
              ),
            }}
          />

          <Button
            type="submit"
            variant="contained"
            color="primary"
            size="large"
            disabled={loading}
            sx={{ mt: 1 }}
          >
            {loading ? "Signing in..." : "Sign In"}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
};

// --- TRIP FORM MODAL COMPONENT ---

const initialFormState = {
  partyName: "",
  type: 20, // Default to 20
  destination: "",
  date: new Date().toISOString().substring(0, 10), // YYYY-MM-DD
  rate: 0,                 // <-- ensure rate exists and defaults to 0
  contactName: "",
  contactNumber: "",
  phoneNumber: "", // new
  count: 1,        // new
  remarks: "",
};

const TripFormModal = ({ isOpen, onClose, onTripAdded, lastTripId }) => {
  const [formData, setFormData] = useState(initialFormState);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedLocation, setSelectedLocation] = useState(null);

  // location autocomplete state
  const [locQuery, setLocQuery] = useState("");
  const [locationOptions, setLocationOptions] = useState([]);
  const [locLoading, setLocLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "type") {
      const newType = Number(value);
      setFormData((prev) => ({
        ...prev,
        type: newType,
        rate:
          selectedLocation && newType === 40
            ? Number(selectedLocation.cashRate40Ft || selectedLocation.cashRate40 || 0)
            : selectedLocation
            ? Number(selectedLocation.cashRate20Ft || selectedLocation.cashRate20 || 0)
            : prev.rate,
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: name === "rate" || name === "count" ? Number(value) : value,
    }));
  };

  // fetch location options when modal opens and when query changes (debounced)
  // initialize form once when modal opens (do NOT reset on locQuery changes)
  useEffect(() => {
    if (!isOpen) {
      setLocationOptions([]);
      setLocQuery("");
      setSelectedLocation(null);
      setFormData(initialFormState);
      return;
    }

    try {
      const userData = JSON.parse(localStorage.getItem("userData") || "{}");
      setFormData((prev) => ({
        // preserve any already typed values (if reopening), but ensure phoneNumber is populated
        ...prev,
        phoneNumber: userData.phoneNumber ? String(userData.phoneNumber) : prev.phoneNumber || "",
      }));
    } catch (err) {
      console.error("Error loading user data:", err);
    }
    // run only when modal open state changes
  }, [isOpen]);

  // fetch location options when query changes (debounced) — does NOT touch formData
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    let timer;

    const doFetch = async () => {
      setLocLoading(true);
      try {
        const resp = await getLocationsWithRate(locQuery);
        const list = resp?.data?.locations || resp?.data || [];
        if (active) setLocationOptions(list);
      } catch (err) {
        console.error("Failed to load locations:", err);
        if (active) setLocationOptions([]);
      } finally {
        if (active) setLocLoading(false);
      }
    };

    timer = setTimeout(doFetch, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [locQuery, isOpen]);

  const handleLocationSelect = (event, value) => {
    if (!value) {
      setSelectedLocation(null);
      setFormData((prev) => ({ ...prev, destination: "", rate: 0 }));
      return;
    }

    const locName = value.locationName || value.location || value.name || "";
    const rateForType =
      Number(formData.type) === 40
        ? Number(value.cashRate40Ft || value.cashRate40 || 0)
        : Number(value.cashRate20Ft || value.cashRate20 || 0);

    setSelectedLocation(value);
    setFormData((prev) => ({ ...prev, destination: locName, rate: rateForType }));
  };

  const validatePhoneNumber = (number) => {
    const cleaned = String(number).replace(/\D/g, ''); // Remove non-digits
    return cleaned.length >= 10 && cleaned.length <= 12;
  };

  const generateTripId = () => {
    const seq = lastTripId + 1;
    return `TRIP-${String(seq).padStart(4, "0")}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // compute destination and rate from selectedLocation if needed
    const destination = selectedLocation?.locationName || formData.destination;
    const rate =
      formData.rate && Number(formData.rate) > 0
        ? Number(formData.rate)
        : selectedLocation
        ? Number(formData.type) === 40
          ? Number(selectedLocation.cashRate40Ft || selectedLocation.cashRate40 || 0)
          : Number(selectedLocation.cashRate20Ft || selectedLocation.cashRate20 || 0)
        : 0;

    // Validate required fields (partyName optional)
    if (!destination || !formData.contactName || !formData.contactNumber) {
      setError("Please fill required fields: Destination, Contact Name, Contact Number");
      setLoading(false);
      return;
    }

    // Validate contact number
    if (!validatePhoneNumber(formData.contactNumber)) {
      setError("Contact number must be between 10 and 12 digits");
      setLoading(false);
      return;
    }

    try {
      // Get user data from localStorage
      const userData = JSON.parse(localStorage.getItem('userData') || '{}');
      const companyId = userData.companyId?._id || userData.companyId || null;
      const creatorId = userData._id || MOCK_USER_ID; // use userData._id

      if (!companyId) {
        throw new Error('Company ID not found. Please login again.');
      }

      const newTrip = {
        companyId,
        partyName: formData.partyName || "", // optional
        type: Number(formData.type) || 20,
        destination,
        rate: Number(rate) || 0,
        remarks: formData.remarks,
        contactName: formData.contactName,
        contactNumber: formData.contactNumber,
        phoneNumber: userData.phoneNumber || formData.phoneNumber || '',
        count: Number(formData.count) || 1,
        date: formData.date,
        tripBookingId: generateTripId(),
        status: "INQUEUE",
        createdUserId: creatorId, // use _id
      };

      await addTrip(newTrip);
      setFormData(initialFormState);
      setSelectedLocation(null);
      onTripAdded();
      onClose();
    } catch (err) {
      console.error("Error adding trip:", err);
      setError(err.message || 'Failed to add trip');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={isOpen} onClose={onClose} aria-labelledby="trip-modal-title">
      <Box component="form" onSubmit={handleSubmit} sx={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", width: { xs: "95%", sm: 400, md: 550 }, bgcolor: "background.paper", boxShadow: 24, p: 4, borderRadius: 4, outline: "none" }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3, borderBottom: "1px solid #eee" }}>
          <Typography id="trip-modal-title" variant="h5" sx={{ display: "flex", alignItems: "center", fontWeight: "bold", color: "primary.main" }}>
            <AddIcon sx={{ mr: 1 }} /> Book New Trip
          </Typography>
          <Button onClick={onClose} sx={{ minWidth: 0, p: 1, borderRadius: "50%" }}><CloseIcon /></Button>
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
         <TextField 
            label="Party Name (Optional)"
            name="partyName"
            value={formData.partyName}
            onChange={handleChange}
            fullWidth
            variant="outlined"
          />

          <TextField select label="Container Type" name="type" value={formData.type} onChange={handleChange} fullWidth required variant="outlined">
            <MenuItem value={20}>20 Feet</MenuItem>
            <MenuItem value={40}>40 Feet</MenuItem>
          </TextField>

          <Autocomplete
            fullWidth
            options={locationOptions}
            getOptionLabel={(opt) => typeof opt === "string" ? opt : opt.locationName || opt.name || opt.location || ""}
            loading={locLoading}
            onInputChange={(e, value) => setLocQuery(value)}
            onChange={handleLocationSelect}
            isOptionEqualToValue={(option, value) => (option.locationName || option.name) === (value?.locationName || value?.name)}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Destination (search)"
                required
                variant="outlined"
                InputProps={{
                  ...params.InputProps,
                  endAdornment: <> {locLoading ? <CircularProgress size={18} /> : null} {params.InputProps.endAdornment} </>
                }}
              />
            )}
          />

          <TextField label="Trip Date" disabled name="date" type="date" value={formData.date} onChange={handleChange} fullWidth required variant="outlined" InputLabelProps={{ shrink: true }} />

          <TextField label="Contact Name" name="contactName" value={formData.contactName} onChange={handleChange} fullWidth required variant="outlined" />
          <TextField
            label="Contact Number"
            name="contactNumber"
            value={formData.contactNumber}
            onChange={(e) => {
              const value = String(e.target.value).replace(/\D/g, ''); // Only allow digits
              if (value.length <= 12) { // Prevent input longer than 12 digits
                handleChange({
                  target: { name: 'contactNumber', value }
                });
              }
            }}
            error={formData.contactNumber && !validatePhoneNumber(formData.contactNumber)}
            helperText={formData.contactNumber && !validatePhoneNumber(formData.contactNumber) 
              ? "Must be 10-12 digits" 
              : ""}
            fullWidth
            required
            variant="outlined"
            inputProps={{
              pattern: "[0-9]*",
              inputMode: "numeric"
            }}
          />
        
          <TextField label="Count" name="count" type="number" value={formData.count} onChange={handleChange} fullWidth required variant="outlined" inputProps={{ min: 1 }} />

          <TextField label="Rate (Currency)" name="rate" type="number" value={formData.rate} onChange={handleChange} fullWidth required variant="outlined" inputProps={{ min: 0 }} sx={{ gridColumn: { xs: "span 1", sm: "span 1" } }} />
          <TextField label="Remarks (Optional)" name="remarks" multiline rows={2} value={formData.remarks} onChange={handleChange} fullWidth variant="outlined" sx={{ gridColumn: { xs: "span 1", sm: "span 2" } }} />
        </Box>

        <Box sx={{ pt: 3, display: "flex", justifyContent: "flex-end" }}>
          <Button onClick={onClose} variant="outlined" sx={{ mr: 2, color: "text.primary", borderColor: "grey.300" }} disabled={loading}>Cancel</Button>
          <Button type="submit" variant="contained" color="primary" disabled={loading} startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <AddIcon />}>
            {loading ? "Saving..." : "Save Trip"}
          </Button>
        </Box>
      </Box>
    </Modal>
  );
};

// --- TRIP MANAGEMENT TABLE/UI COMPONENT (PRESENTATIONAL) ---

const TripManagement = ({
  trips,
  onTripCanceld,
  triggerRefresh,
  currentPage,
  limit,
  totalPages,
  totalTrips,
  onPageChange,
  onLimitChange,
  lastTripId,
  statusFilter,
  setStatusFilter,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);

  const handleStatusChange = (value) => {
    console.log(value);
    setStatusFilter(value); // ✅ use the setter from props
    triggerRefresh(); // Refresh data after changing status
  };

  const [filter, setFilter] = useState("");
  const [cancelConfirm, setCancelConfirm] = useState(null); // { id: string, bookingId: string }
  const muiTheme = useTheme();
  const [viewDetails, setViewDetails] = useState(null);

  const displayedTrips = searchResults || trips;

  useEffect(() => {
    let timer;
    const doSearch = async () => {
      if (!searchQuery.trim()) {
        setSearchResults(null);
        setSearchError(null);
        return;
      }

      setIsSearching(true);
      setSearchError(null);

      try {
        const response = await searchTrips(searchQuery);
        setSearchResults(response?.data?.trips || []);
      } catch (err) {
        console.error("Search failed:", err);
        setSearchError("Search failed. Please try again.");
        setSearchResults(null);
      } finally {
        setIsSearching(false);
      }
    };

    // Clear previous timer
    clearTimeout(timer);
    // Set new timer
    timer = setTimeout(doSearch, 500);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const filteredTrips = useMemo(() => {
    const search = filter.toLowerCase();
    return trips
      .filter(
        (trip) =>
          trip.partyName?.toLowerCase().includes(search) ||
          trip.destination?.toLowerCase().includes(search) ||
          trip.tripBookingId?.toLowerCase().includes(search) ||
          trip.contactName?.toLowerCase().includes(search)
      )
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [trips, filter]);

  const handleCancelConfirmed = useCallback(async () => {

    if (!cancelConfirm) return;

    const { id: tripId, bookingId: tripBookingId, popupRemarks } = cancelConfirm;
        const remarks = (popupRemarks && String(popupRemarks).trim()) || "Cancelled by forwarder";
   console.log("Cancelling trip:", tripId, tripBookingId);
   console.log("Current cancelConfirm state:", cancelConfirm);
    try {
      await cancelTrip(tripBookingId, remarks);
      console.log(
        `Trip ID ${tripId} (Booking ID ${tripBookingId}) successfully canceld!`
      );
      toast.success("Trip cancelled");
      // ✅ Refresh the data after cancellation
      onTripCanceld();
    } catch (e) {
      console.error("Error removing document:", e);
      toast.error(`Failed to cancel trip: ${e.message}`);
      // TODO: show a user-friendly alert/snackbar here if needed
    } finally {
      setCancelConfirm(null);
    }
  }, [cancelConfirm, onTripCanceld]);


  const formatTripDetails = (trip) => {
  const relevantDetails = {
    "_id": trip._id,
    "Trip ID": trip.tripBookingId,
    "Company": trip.companyId?.name || "N/A",
    "Party Name": trip.partyName || "N/A",
    "Container Type": `${trip.type} Feet`,
    "Destination": trip.destination,
    "Date": formatDate(trip.date),
    "Status": trip.status?.toUpperCase() || "N/A",
    "Rate": `₹${trip.rate}`,
    "Contact Name": trip.contactName,
    "Contact Number": trip.contactNumber,
    "Remarks": trip.remarks || "N/A",
    "Created By": trip.createdBy,
    "Created At": formatDate(trip.createdAt),
    "Updated At": formatDate(trip.updatedAt)
  };
  return relevantDetails;
};

  const getStatusProps = (status) => {
    switch (status?.toLowerCase()) {
      case "completed":
        return { label: "Completed", color: "success", icon: <CheckCircle /> };
      case "inqueue":
        return {
          label: "In Queue",
          color: "warning",
          icon: <HourglassEmpty />,
        };
      case "inprogress":
        return {
          label: "In Progress",
          color: "info",
          icon: <AssignmentTurnedIn />,
        };
      case "accepted":
        return { label: "Accepted", color: "primary", icon: <DoneAll /> };
      case "rejected":
        return { label: "Rejected", color: "error", icon: <Block /> };
      case "allocated":
        return { label: "Allocated", color: "secondary", icon: <DoneAll /> };
      case "cancelled":
        return { label: "Cancelled", color: "error", icon: <Cancel /> };
      case "autocancelled":
        return { label: "Auto Cancelled", color: "error", icon: <Cancel /> };
      default:
        return { label: "Unknown", color: "default" };
    }
  };
  // Custom Card Row for Mobile Responsiveness
  const MobileTripCard = ({ trip }) => {
    const statusProps = getStatusProps(trip.status);

    return (
      <Paper elevation={4} sx={{ p: 2, mb: 2, display: { md: "none" } }}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1px solid",
            borderColor: "grey.200",
            pb: 1,
            mb: 1,
          }}
        >
          <Typography variant="h6" color="primary">
            {trip.tripBookingId || "N/A"}
          </Typography>
          <Chip
            label={statusProps.label}
            color={statusProps.color}
            size="small"
            icon={statusProps.icon}
          />
        </Box>

        <Typography variant="body2">
          <Box component="span" fontWeight="bold">
            Company:
          </Box>{" "}
          {trip.companyId.name}
        </Typography>
        <Typography variant="body2">
          <Box component="span" fontWeight="bold">
            Destination:
          </Box>{" "}
          {trip.destination}
        </Typography>
        <Typography variant="body2">
          <Box component="span" fontWeight="bold">
            Type:
          </Box>{" "}
          {trip.type}' Container
        </Typography>
        <Typography variant="body2">
          <Box component="span" fontWeight="bold">
            Date:
          </Box>{" "}
          {formatDate(trip.date)}
        </Typography>
        <Box sx={{ textAlign: "right", pt: 1 }}>
          <Button
            variant="outlined"
            color="primary"
            size="small"
            startIcon={<InfoIcon />}
            onClick={() => setViewDetails(trip)}
            sx={{ mr: 1 }}
          >
            Details
          </Button>

          <Button
            variant="outlined"
            color="secondary"
            size="small"
            disabled={trip.status.toLowerCase() === "cancelled" || trip.status.toLowerCase() === "completed" 
              || trip.status.toLowerCase() === "rejected" || trip.status.toLowerCase() === "autocancelled"
            }
            startIcon={<CancelIcon />}
            onClick={() =>
              setCancelConfirm({ id: trip._id, bookingId: trip.tripBookingId })
            }
          >
            Cancel
          </Button>
        </Box>
      </Paper>
    );
  };

  return (
    <Box sx={{ p: { xs: 2, sm: 3, lg: 4 } }}>
      <Typography
        variant="h4"
        component="h1"
        gutterBottom
        sx={{
          fontWeight: "800",
          display: "flex",
          alignItems: "center",
          color: "text.primary",
        }}
      >
        <ShipIcon sx={{ mr: 2, fontSize: 36, color: "primary.main" }} />
        Trip Management Dashboard
      </Typography>

      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          justifyContent: "space-between",
          alignItems: { xs: "stretch", sm: "center" },
          mb: 3,
          gap: 2,
        }}
      >
        {/* Search Bar */}
        <TextField
          type="search"
          placeholder="Search by Trip ID or Company Name..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          sx={{ width: { xs: "100%", sm: 300 } }}
          variant="outlined"
          size="small"
          InputProps={{
            endAdornment: isSearching && (
              <InputAdornment position="end">
                <CircularProgress size={20} />
              </InputAdornment>
            ),
          }}
        />

        <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel>Status</InputLabel>
            <Select
              label="Status"
              value={statusFilter}
              onChange={(e) => handleStatusChange(e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="inqueue">In Queue</MenuItem>
              <MenuItem value="inprogress">In Progress</MenuItem>
              <MenuItem value="accepted">Accepted</MenuItem>
              <MenuItem value="allocated">Allocated</MenuItem>
              <MenuItem value="completed">Completed</MenuItem>
              <MenuItem value="rejected">Rejected</MenuItem>
              <MenuItem value="cancelled">Cancelled</MenuItem>
              <MenuItem value="autocancelled">Auto Cancelled</MenuItem>
            </Select>
          </FormControl>

          <Button
            onClick={() => setIsModalOpen(true)}
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            sx={{
              py: 1.5,
              px: 3,
              fontWeight: "bold",
              "&:hover": { transform: "scale(1.02)" },
              transition: "transform 0.2s",
            }}
          >
            Add New Trip
          </Button>
        </Box>
      </Box>

      {searchError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {searchError}
        </Alert>
      )}

      {searchQuery &&
        !isSearching &&
        !searchError &&
        searchResults?.length === 0 && (
          <Alert severity="info" sx={{ mb: 2 }}>
            No results found for "{searchQuery}"
          </Alert>
        )}

      {/* Trip List - Table for Desktop, Cards for Mobile */}
      <Paper elevation={3}>
        <TableContainer sx={{ display: { xs: "none", md: "block" } }}>
          <Table stickyHeader>
            <TableHead>
              <TableRow sx={{ bgcolor: muiTheme.palette.grey[100] }}>
                {[
                  "Trip ID",
                  "Company Name",
                  "Destination",
                  "Type",
                  "Date",
                  "Status",
                  "Actions",
                ].map((header) => (
                  <TableCell
                    key={header}
                    align={
                      header === "Status" || header === "Actions"
                        ? "right"
                        : "left"
                    }
                    sx={{
                      fontWeight: "bold",
                      color: muiTheme.palette.text.secondary,
                    }}
                  >
                    {header}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
                          {displayedTrips && displayedTrips.length > 0 ? (
                displayedTrips.map((trip) => {
                  const statusProps = getStatusProps(trip.status);
                  return (
                    <TableRow key={trip._id} hover>
                      <TableCell component="th" scope="row">
                        {trip.tripBookingId || "N/A"}
                      </TableCell>
                      <TableCell>{trip.companyId.name}</TableCell>
                      <TableCell>{trip.destination}</TableCell>
                      <TableCell>{trip.type}'</TableCell>
                      <TableCell>{formatDate(trip.date)}</TableCell>
                      <TableCell align="right">
                        <Chip
                          label={statusProps.label}
                          color={statusProps.color}
                          size="small"
                        />
                      </TableCell>
                      <TableCell align="right">
                        {/* Info/View Icon */}
                        <Button
                          color="primary"
                          size="small"
                          onClick={() => setViewDetails(trip)}
                          sx={{ p: 1, minWidth: 0, borderRadius: "50%", mr: 1 }}
                        >
                          <InfoIcon />
                        </Button>

                        {/* Cancel Icon */}
                        <Button
                          color="error"
                          size="small"
                          onClick={() =>
                            setCancelConfirm({
                              id: trip._id,
                              bookingId: trip.tripBookingId,
                            })
                          }
                           disabled={trip.status.toLowerCase() === "cancelled" || trip.status.toLowerCase() === "completed" 
              || trip.status.toLowerCase() === "rejected" || trip.status.toLowerCase() === "autocancelled"
            }
                          sx={{ p: 1, minWidth: 0, borderRadius: "50%" }}
                        >
                          <CancelIcon />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                    <Typography color="text.secondary">
                      {filter
                        ? "No trips match your search criteria on this page."
                        : "No trips loaded"}
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Mobile Cards View */}
      <Box sx={{ mt: 3, display: { xs: "block", md: "none" } }}>
        {displayedTrips && displayedTrips.length > 0 ? (
  displayedTrips.map((trip) => (
            <MobileTripCard key={trip._id} trip={trip} />
          ))
        ) : (
          <Alert severity="info" sx={{ mt: 2 }}>
            {searchQuery.trim()
      ? `No results found for "${searchQuery}"`
      : "No trips loaded. Ensure your Node.js API is running at " +
        API_BASE_URL}
          </Alert>
        )}
      </Box>

   {!searchResults && totalTrips > 0 && (
  // --- PAGINATION CONTROLS ---
  <Box
    sx={{
      mt: 3,
      display: "flex",
      justifyContent: { xs: "center", md: "space-between" },
      alignItems: "center",
      flexDirection: { xs: "column", md: "row" },
      gap: 2,
    }}
  >
    {/* Rows per page selector and total count */}
    <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
      <Typography variant="body2" color="text.secondary">
        Rows per page:
      </Typography>
      <Select
        value={limit}
        onChange={onLimitChange}
        size="small"
        sx={{ borderRadius: 3, fontWeight: "bold" }}
      >
        {[5, 10, 25, 50].map((pageSize) => (
          <MenuItem key={pageSize} value={pageSize}>
            {pageSize}
          </MenuItem>
        ))}
      </Select>
      <Typography variant="body2" color="text.secondary">
        {totalTrips} Total Trips
      </Typography>
    </Box>

    {/* Pagination control */}
    <Pagination
      count={totalPages}
      page={currentPage}
      onChange={onPageChange}
      color="primary"
      showFirstButton
      showLastButton
      shape="rounded"
      size="large"
    />
  </Box>
)}


     <Dialog
  open={!!viewDetails}
  onClose={() => setViewDetails(null)}
  maxWidth="sm"
  fullWidth
>
  <DialogTitle>
    Trip Details: {viewDetails?.tripBookingId}
    <Chip
      label={viewDetails?.status?.toUpperCase() || "N/A"}
      color={getStatusProps(viewDetails?.status).color}
      size="small"
      sx={{ ml: 2 }}
    />
  </DialogTitle>
  <DialogContent dividers>
    {viewDetails && (
      <Box sx={{ display: "grid", gap: 2 }}>
        {Object.entries(formatTripDetails(viewDetails)).map(([key, value]) => (
          <Box 
            key={key} 
            sx={{ 
              display: "flex", 
              borderBottom: "1px solid #eee",
              py: 1
            }}
          >
            <Typography 
              variant="body1" 
              sx={{ 
                fontWeight: "bold", 
                width: "140px",
                color: "text.secondary"
              }}
            >
              {key}:
            </Typography>
            <Typography variant="body1" sx={{ flex: 1 }}>
              {value}
            </Typography>
          </Box>
        ))}
      </Box>
    )}
  </DialogContent>
  <DialogActions>
    <Button onClick={() => setViewDetails(null)} variant="outlined">
      Close
    </Button>
  </DialogActions>
</Dialog>

      <TripFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onTripAdded={triggerRefresh}
        lastTripId={lastTripId}
      />

      {/* Cancel Confirmation Dialog */}
           <Dialog open={!!cancelConfirm} onClose={() => setCancelConfirm(null)}>
        <DialogTitle sx={{ color: "error.main" }}>Confirm Cancellation</DialogTitle>
        <DialogContent dividers>
          <Typography sx={{ mb: 2 }}>
            Are you sure you want to cancel Trip ID <strong>{cancelConfirm?.bookingId}</strong>? This action cannot be undone.
          </Typography>

          {/* Optional remarks input (not mandatory) */}
          <TextField
            label="Remarks (optional)"
            fullWidth
            multiline
            rows={3}
            value={cancelConfirm?.remarks || ""}
            onChange={(e) =>
              setCancelConfirm((prev) => ({ ...(prev || {}), remarks: e.target.value }))
            }
            placeholder="Add remarks (optional) - default will be used if left empty"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelConfirm(null)} variant="outlined">
            Close
          </Button>
          <Button
            onClick={handleCancelConfirmed}
            color="error"
            variant="contained"
            autoFocus
          >
            Cancel
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

// --- DASHBOARD COMPONENT (CONTAINER/LOGIC) ---
// This component handles all state management and data fetching for the trips.

const Dashboard = ({ handleLogout, authUser }) => {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(false);
  const [triggerFetch, setTriggerFetch] = useState(0);
  // --- PAGINATION STATE ---
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10); // Default items per page
  const [totalTrips, setTotalTrips] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  // --------------------------
  const [statusFilter, setStatusFilter] = useState("inqueue");
  const userName = authUser?.userName || "Unknown User";

  const userId = MOCK_USER_ID;

  const triggerRefresh = useCallback(() => {
    setTriggerFetch((prev) => prev + 1);
    setCurrentPage(1);
  }, []);

  // Handlers for pagination controls
  const handlePageChange = useCallback((event, value) => {
    setCurrentPage(value);
  }, []);

  const handleLimitChange = useCallback((event) => {
    const newLimit = Number(event.target.value);
    setLimit(newLimit);
    // Reset to page 1 whenever the limit changes
    setCurrentPage(1);
  }, []);

  // Data Fetching (runs on mount and when triggerFetch, currentPage, or limit changes)
  useEffect(() => {
    const loadTrips = async () => {
      setLoading(true);
      try {
        console.log("Loading trips with:", {
          currentPage,
          limit,
          statusFilter,
        });
        const data = await fetchTrips({
          page: currentPage,
          limit,
          status: statusFilter, // ✅ Pass the status here
        });
const payload = data?.data ?? null;

if(!data.data){
  toast.error("No trip bookings found");
}

        setTrips(payload?.trips || []);
        setTotalTrips(payload?.total || 0);
        setTotalPages(payload?.totalPages || 0);
        setCurrentPage(payload?.page || 1);
      } catch (e) {
        console.log(e)
        console.error("Failed to load trips from API:", e);
        toast.error("Failed to load trips. Please try again.");
          setTrips([]);
        setTotalTrips(0);
        setTotalPages(0);
      } finally {
        setLoading(false);
      }
    };

    loadTrips();
  }, [triggerFetch, currentPage, limit, statusFilter]); // ✅ include statusFilter

  // Find the highest numerical ID for client-side trip ID simulation
  const lastTripId = useMemo(() => {
    // This is a naive client-side implementation. In a real app, the server would provide the last ID.
    return trips.reduce((max, trip) => {
      if (!trip.tripBookingId) return max;
      const match = trip.tripBookingId.match(/TRIP-(\d+)/);
      const idNum = match ? parseInt(match[1], 10) : 0;
      return idNum > max ? idNum : max;
    }, 0);
  }, [trips]);

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      {/* Header */}
      <AppBar position="sticky" elevation={4} sx={{ bgcolor: "white" }}>
        <Toolbar>
          <Box sx={{ flexGrow: 1, display: "flex", alignItems: "center" }}>
            <Typography
              variant="h6"
              component="div"
              sx={{
                fontWeight: "bold",
                color: "primary.main",
                display: { xs: "none", sm: "block" },
              }}
            >
              Forwarder Panel
            </Typography>
            <Typography
              variant="h6"
              component="div"
              sx={{
                fontWeight: "bold",
                color: "primary.main",
                display: { xs: "block", sm: "none" },
              }}
            >
              F-Panel
            </Typography>
            <Chip
              label={`User: ${userName}`}
              size="small"
              sx={{
                ml: 2,
                bgcolor: "grey.100",
                color: "text.secondary",
                fontWeight: "bold",
              }}
            />
            {loading && (
              <Box
                sx={{
                  ml: 2,
                  display: "flex",
                  alignItems: "center",
                  color: "primary.main",
                }}
              >
                <CircularProgress size={16} color="inherit" sx={{ mr: 1 }} />
                <Typography variant="caption">Loading Trips...</Typography>
              </Box>
            )}
          </Box>
          <Button
            onClick={handleLogout}
            variant="contained"
            color="secondary"
            size="small"
            startIcon={<LogoutIcon />}
          >
            Logout
          </Button>
        </Toolbar>
      </AppBar>

      {/* Main Content */}
      <Container maxWidth="xl">
        <TripManagement
          trips={trips}
          onTripCanceld={triggerRefresh}
          triggerRefresh={triggerRefresh}
          currentPage={currentPage}
          limit={limit}
          totalPages={totalPages}
          totalTrips={totalTrips}
          onPageChange={handlePageChange}
          onLimitChange={handleLimitChange}
          lastTripId={lastTripId}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          loggedInUserName={userName} // pass userName down for TripFormModal
        />
      </Container>
    </Box>
  );
};

// --- MAIN APP COMPONENT (AUTHENTICATION) ---

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(
    () => !!localStorage.getItem("authToken")
  );
  const [loading, setLoading] = useState(true);
  // initialize authUser from stored userData if present
  const [authUser, setAuthUser] = useState(() => {
    try {
      const raw = localStorage.getItem("userData");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const token = localStorage.getItem("authToken");
    if (token) setIsAuthenticated(true);
    setLoading(false);
  }, []);

  const handleLogin = useCallback(({ token, user }) => {
    if (token) localStorage.setItem("authToken", token);
    if (user) localStorage.setItem("userData", JSON.stringify(user));
    setAuthUser(user || null);
    setIsAuthenticated(true);
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem("authToken");
    localStorage.removeItem("userData");
    setIsAuthenticated(false);
    setAuthUser(null);
  }, []);

  if (loading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} newestOnTop closeOnClick pauseOnHover draggable pauseOnFocusLoss />
      {isAuthenticated ? (
        <Dashboard handleLogout={handleLogout} authUser={authUser} />
      ) : (
        <LoginScreen loading={loading} onLogin={handleLogin} />
      )}
    </ThemeProvider>
  );
};

export default App;

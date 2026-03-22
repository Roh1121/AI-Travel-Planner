/**
 * App Root
 *
 * Routing structure:
 *  - /            → HomePage (public marketing)
 *  - /login       → LoginPage (public)
 *  - /dashboard   → ProtectedRoute(Dashboard)
 *  - /create-trip → ProtectedRoute(CreateTrip)
 *  - /trip/:tripId → ProtectedRoute(TripDetails)
 *  - /trip/:tripId/book → ProtectedRoute(BookingPage)
 *  - /trip/:tripId/weather → ProtectedRoute(TripWeather)
 */

import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import HomePage from "./pages/HomePage";
import Dashboard from "./pages/Dashboard";
import CreateTrip from "./pages/CreateTrip";
import TripDetails from "./pages/TripDetails";
import BookingPage from "./pages/BookingPage";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import TripPreview from "./pages/TripPreview";
import TripWeather from "./pages/TripWeather";
import ChatBot from "./components/ChatBot";

const ChatBotWrapper = () => {
  const location = useLocation();
  const hideOnRoutes = ["/login", "/signup"];
  if (hideOnRoutes.includes(location.pathname)) return null;
  return <ChatBot />;
};

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          {/* Protected routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/create-trip"
            element={
              <ProtectedRoute>
                <CreateTrip />
              </ProtectedRoute>
            }
          />
          <Route
            path="/trip/:tripId"
            element={
              <ProtectedRoute>
                <TripDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/trip/:tripId/weather"
            element={
              <ProtectedRoute>
                <TripWeather />
              </ProtectedRoute>
            }
          />
          <Route
            path="/trip/:tripId/book"
            element={
              <ProtectedRoute>
                <BookingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/trip-preview"
            element={
              <ProtectedRoute>
                <TripPreview />
              </ProtectedRoute>
            }
          />
        </Routes>
        <ChatBotWrapper />
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;

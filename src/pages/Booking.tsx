/**
 * Booking Page
 *
 * Displays mock bookings for a trip. The trip ID is read from the URL
 * via useParams(). Each booking shows its type, provider, price, and
 * status. No Firebase or service layer usage in this phase.
 */

import { useParams, useNavigate } from "react-router-dom";
import { mockBookings, mockTrips } from "../data/mockData";

const Booking = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const trip = mockTrips.find((t) => t.id === id);

  return (
    <div className="detail-page">
      <header className="detail-header">
        <button className="btn-back" onClick={() => navigate(`/trip/${id}`)}>
          ← Trip Details
        </button>
      </header>

      <h2>Bookings {trip ? `— ${trip.destination}` : ""}</h2>

      <div className="bookings-list">
        {mockBookings.map((booking) => (
          <div key={booking.id} className="booking-card">
            <div className="booking-card-header">
              <span className="booking-type">{booking.type}</span>
              <span className={`status-badge status-${booking.status}`}>
                {booking.status}
              </span>
            </div>
            <p>
              <strong>Provider:</strong> {booking.provider}
            </p>
            <p>
              <strong>Price:</strong> ${booking.price.toLocaleString()}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Booking;

/**
 * TripCard — Reusable Component
 *
 * Renders a single trip summary card with destination, dates, budget,
 * status, and a "View Details" button that navigates to /trip/:id.
 */

import { useNavigate } from "react-router-dom";
import type { MockTrip } from "../data/mockData";

interface TripCardProps {
  trip: MockTrip;
}

const TripCard = ({ trip }: TripCardProps) => {
  const navigate = useNavigate();

  return (
    <div className="trip-card">
      <div className="trip-card-header">
        <h3>{trip.destination}</h3>
        <span className={`status-badge status-${trip.status}`}>
          {trip.status}
        </span>
      </div>

      <div className="trip-card-body">
        <p>
          <strong>Dates:</strong> {trip.startDate} → {trip.endDate}
        </p>
        <p>
          <strong>Budget:</strong> ${trip.budget.toLocaleString()}
        </p>
      </div>

      <button
        className="btn-primary"
        onClick={() => navigate(`/trip/${trip.id}`)}
      >
        View Details
      </button>
    </div>
  );
};

export default TripCard;

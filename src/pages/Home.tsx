/**
 * Home Page
 *
 * Landing page with destination and budget inputs. On submit the user
 * is navigated to /dashboard. No data is persisted in this phase —
 * the form is purely for UI structure and navigation flow.
 */

import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

const Home = () => {
  const navigate = useNavigate();

  const [destination, setDestination] = useState("");
  const [budget, setBudget] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    navigate("/dashboard");
  };

  return (
    <div className="page-center">
      <form className="home-form" onSubmit={handleSubmit}>
        <h1>AI Travel Planner</h1>
        <p className="home-subtitle">
          Plan your next adventure in seconds.
        </p>

        <label htmlFor="destination">Destination</label>
        <input
          id="destination"
          type="text"
          placeholder="e.g. Tokyo, Japan"
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          required
        />

        <label htmlFor="budget">Budget (₹)</label>
        <input
          id="budget"
          type="number"
          placeholder="e.g. 3000"
          min={0}
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          required
        />

        <button type="submit" className="btn-primary">
          Plan Trip
        </button>
      </form>
    </div>
  );
};

export default Home;

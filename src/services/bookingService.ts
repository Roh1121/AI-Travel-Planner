/**
 * Booking Service
 *
 * Clean abstraction over the booking operations in tripService.
 * Pages import from here rather than calling addBooking directly.
 */

import { addBooking } from "./tripService";
import type { BookingType } from "../types/firestore";

export const createBooking = async (data: {
  tripId: string;
  userId: string;
  bookingType: BookingType;
  amount: number;
}): Promise<string> => {
  return addBooking(data.tripId, {
    type: data.bookingType,
    provider: data.bookingType,
    price: data.amount,
    status: "suggested",
  });
};

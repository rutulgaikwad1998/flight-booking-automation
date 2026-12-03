interface PricedFlight {
  price: number;
}

export function findCheapestFlight<T extends PricedFlight>(flights: readonly T[]): T {
  if (flights.length === 0) {
    throw new Error('Cannot identify the cheapest flight from an empty list');
  }

  return flights.reduce((cheapest, flight) =>
    flight.price < cheapest.price ? flight : cheapest,
  );
}

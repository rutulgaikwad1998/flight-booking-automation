import { expect, test } from '@playwright/test';
import {
  description,
  epic,
  feature,
  parameter,
  severity,
  step,
  story,
} from 'allure-js-commons';
import { ConfirmationPage } from '../pages/confirmation-page';
import type { BookingConfirmation } from '../pages/confirmation-page';
import { FlightResultsPage } from '../pages/flight-results-page';
import type { FlightOption } from '../pages/flight-results-page';
import { HomePage } from '../pages/home-page';
import { PurchasePage } from '../pages/purchase-page';
import { createPassengerData } from '../test-data/passenger-data';
import { findCheapestFlight } from '../utils/flight-pricing';
import { logger } from '../utils/logger';
import { parseMoney } from '../utils/money';

test('books the cheapest available flight from Boston to London', async ({ page }, testInfo) => {
  await epic('Travel Booking');
  await feature('Flight Booking');
  await story('Cheapest Flight Booking');
  await severity('critical');
  await description(
    'Searches Boston to London, books the lowest-priced available flight, and validates the confirmation.',
  );
  await parameter('Browser', testInfo.project.use.browserName ?? 'chromium');
  await parameter('Execution environment', process.env.CI ? 'GitHub Actions' : 'local');

  const homePage = new HomePage(page);
  await step('Launch BlazeDemo and search Boston to London', async () => {
    await homePage.open();
    await homePage.searchFlights('Boston', 'London');
  });

  const resultsPage = new FlightResultsPage(page);
  let flights: FlightOption[] = [];
  await step('Verify the results page and extract flight details', async () => {
    await expect(page.getByRole('heading', { name: 'Flights from Boston to London' })).toBeVisible();
    flights = await resultsPage.getFlightOptions();
  });
  await step('Validate that flights are available', async () => {
    expect(flights.length, 'At least one flight must be available').toBeGreaterThan(0);
  });

  let cheapestFlight!: FlightOption;
  await step('Calculate and validate the cheapest flight', async () => {
    cheapestFlight = findCheapestFlight(flights);
    const displayedPrices = await resultsPage.getDisplayedPrices();
    expect(displayedPrices, 'Every listed flight row must have a price').toHaveLength(flights.length);
    expect(
      cheapestFlight.price,
      'The cheapest flight must equal the lowest price shown in the price column',
    ).toBe(Math.min(...displayedPrices));
    for (const price of displayedPrices) {
      expect(price, 'No listed flight may be cheaper than the selected one').toBeGreaterThanOrEqual(
        cheapestFlight.price,
      );
    }
  });

  const reportFlights = flights.map(
    ({ flightNumber, airline, departureTime, arrivalTime, price }) => ({
      flightNumber,
      airline,
      departureTime,
      arrivalTime,
      price,
    }),
  );
  const flightReport = {
    flights: reportFlights,
    cheapestFlight: reportFlights[flights.indexOf(cheapestFlight)],
  };
  logger.info('Available flights', { flights: reportFlights });
  logger.info('Selected cheapest flight', {
    flightNumber: cheapestFlight.flightNumber,
    airline: cheapestFlight.airline,
    price: cheapestFlight.price,
  });
  await testInfo.attach('available-flights.json', {
    body: JSON.stringify(flightReport, null, 2),
    contentType: 'application/json',
  });

  await step('Select the cheapest flight', () =>
    resultsPage.selectFlight(cheapestFlight.rowIndex),
  );

  const purchasePage = new PurchasePage(page);
  const passengerData = createPassengerData();
  await step('Enter dummy passenger and payment details', () =>
    purchasePage.enterPassengerDetails(passengerData),
  );
  await step('Purchase the selected flight', async () => {
    await purchasePage.purchaseFlight();
    await expect(page.getByRole('heading', { name: 'Thank you for your purchase today!' })).toBeVisible();
  });

  const confirmationPage = new ConfirmationPage(page);
  let confirmation!: BookingConfirmation;
  await step('Capture booking ID, amount, and masked card number', async () => {
    confirmation = await confirmationPage.getBookingConfirmation();
  });
  await step('Validate that a booking ID was generated', async () => {
    expect(confirmation.bookingId.trim(), 'A booking ID must be generated').not.toBe('');
  });
  logger.info('Booking confirmation', {
    bookingId: confirmation.bookingId,
    amount: confirmation.amount,
    cardNumber: confirmation.cardNumber,
  });
  await testInfo.attach('booking-confirmation.json', {
    body: JSON.stringify(confirmation, null, 2),
    contentType: 'application/json',
  });
  const confirmedAmount = parseMoney(confirmation.amount);
  const amountMatchesSelectedFare =
    Math.round(confirmedAmount * 100) === Math.round(cheapestFlight.price * 100);
  const amountComparison = {
    selectedFlightPrice: cheapestFlight.price,
    confirmedAmount,
    currency: confirmation.amount.replace(/[\d,. ]/g, ''),
    matchesSelectedFlightPrice: amountMatchesSelectedFare,
    note: amountMatchesSelectedFare
      ? 'The confirmed amount matches the selected flight price.'
      : 'BlazeDemo returned a booking amount that differs from the selected flight price.',
  };
  await testInfo.attach('amount-comparison.json', {
    body: JSON.stringify(amountComparison, null, 2),
    contentType: 'application/json',
  });
  if (!amountMatchesSelectedFare) {
    logger.warn('BlazeDemo confirmation amount differs from selected fare', amountComparison);
  }

  await step('Validate that the confirmed amount is a positive currency amount', async () => {
    expect(confirmation.cardNumber).toMatch(/^(?:x+|\*+)\d{4}$/i);
    expect(confirmation.amount).toMatch(/^\d+(?:\.\d{1,2})?\s+[A-Z]{3}$/);
    expect(confirmedAmount, 'The confirmed amount must be greater than zero').toBeGreaterThan(0);
  });

  await step('Validate that the confirmed amount matches the selected flight price', async () => {
    expect(
      Math.round(confirmedAmount * 100),
      `Confirmed amount (${confirmation.amount}) must equal the selected flight price (${cheapestFlight.price}). ` +
        'Known BlazeDemo defect: confirmation amount is fixed at 555 USD.',
    ).toBe(Math.round(cheapestFlight.price * 100));
  });
});

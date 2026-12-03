import { expect, test } from '@playwright/test';
import { description, epic, feature, parameter, severity, step, story } from 'allure-js-commons';
import { ConfirmationPage } from '../pages/confirmation-page';
import type { BookingConfirmation } from '../pages/confirmation-page';
import { FlightResultsPage } from '../pages/flight-results-page';
import type { FlightOption, SearchedRoute, SubmittedFlight } from '../pages/flight-results-page';
import { HomePage } from '../pages/home-page';
import { PurchasePage } from '../pages/purchase-page';
import type { ReservationSummary } from '../pages/purchase-page';
import { createPassengerData } from '../test-data/passenger-data';
import { isMaskedCardNumber, maskCardNumber } from '../utils/card';
import { findCheapestFlight } from '../utils/flight-pricing';
import { logger } from '../utils/logger';
import { parseCurrencyAmount, toCents } from '../utils/money';

const DEPARTURE_CITY = 'Boston';
const DESTINATION_CITY = 'London';
const FARE_CURRENCY = 'USD';
const REQUIRED_PURCHASE_FIELDS = [
  'inputName',
  'address',
  'city',
  'state',
  'zipCode',
  'cardType',
  'creditCardNumber',
  'creditCardMonth',
  'creditCardYear',
  'nameOnCard',
];

test('books the cheapest available flight from Boston to London', async ({ page }, testInfo) => {
  await epic('Travel Booking');
  await feature('Flight Booking');
  await story('Cheapest Flight Booking');
  await severity('critical');
  await description(
    'Searches Boston to London, books the lowest-priced flight, and validates every workflow step with soft assertions.',
  );
  await parameter('Browser', testInfo.project.use.browserName ?? 'chromium');
  await parameter('Execution environment', process.env.CI ? 'GitHub Actions' : 'local');

  const homePage = new HomePage(page);
  const resultsPage = new FlightResultsPage(page);
  const purchasePage = new PurchasePage(page);
  const confirmationPage = new ConfirmationPage(page);
  const passengerData = createPassengerData();

  await step('Steps 1-4: Launch BlazeDemo and search Boston to London', async () => {
    await homePage.open();
    await homePage.searchFlights(DEPARTURE_CITY, DESTINATION_CITY);
  });

  let flights: FlightOption[] = [];
  let searchedRoute!: SearchedRoute;
  await step('Step 5: Verify flights are displayed', async () => {
    await expect(page).toHaveURL(/reserve\.php/);
    await expect(
      page.getByRole('heading', { name: `Flights from ${DEPARTURE_CITY} to ${DESTINATION_CITY}` }),
    ).toBeVisible();
    flights = await resultsPage.getFlightOptions();
    searchedRoute = await resultsPage.getSearchedRoute();
    expect.soft(searchedRoute, 'Results must be for the searched route').toEqual({
      fromPort: DEPARTURE_CITY,
      toPort: DESTINATION_CITY,
    });
    expect.soft(flights.length, 'Validation 1: at least one flight must be available').toBeGreaterThan(0);
  });

  await step('Step 6: Validate the captured airline, flight number and price of every flight', async () => {
    for (const flight of flights) {
      const row = `Row ${flight.rowIndex + 1}`;
      expect.soft(flight.airline, `${row} must show an airline`).not.toBe('');
      expect.soft(flight.flightNumber, `${row} must show a flight number`).not.toBe('');
      expect
        .soft(flight.flightNumber, `${row} displayed and submitted flight numbers must match`)
        .toBe(flight.submittedFlightNumber);
      expect.soft(flight.currency, `${row} fare must be in ${FARE_CURRENCY}`).toBe(FARE_CURRENCY);
      expect.soft(flight.price, `${row} fare must be positive`).toBeGreaterThan(0);
      expect
        .soft(toCents(flight.price), `${row} displayed and submitted fares must match`)
        .toBe(toCents(flight.submittedPrice));
    }
  });

  let cheapestFlight!: FlightOption;
  await step('Step 7: Identify and validate the cheapest flight', async () => {
    cheapestFlight = findCheapestFlight(flights);
    const lowestDisplayedFare = Math.min(...flights.map((flight) => flight.price));
    expect
      .soft(toCents(cheapestFlight.price), 'Validation 2: the selected flight must have the lowest displayed fare')
      .toBe(toCents(lowestDisplayedFare));
    for (const flight of flights) {
      expect
        .soft(
          flight.price,
          `Validation 2: flight ${flight.flightNumber} must not be cheaper than the selected flight`,
        )
        .toBeGreaterThanOrEqual(cheapestFlight.price);
    }
  });

  await step('Step 8: Log all flight details in the report', async () => {
    const reportFlights = flights.map(
      ({ flightNumber, airline, departureTime, arrivalTime, displayedPrice, price, currency }) => ({
        flightNumber,
        airline,
        departureTime,
        arrivalTime,
        displayedPrice,
        price,
        currency,
      }),
    );
    const flightReport = {
      route: searchedRoute,
      flights: reportFlights,
      cheapestFlight: reportFlights[flights.indexOf(cheapestFlight)],
    };
    logger.info('Available flights', flightReport);
    await testInfo.attach('available-flights.json', {
      body: JSON.stringify(flightReport, null, 2),
      contentType: 'application/json',
    });
  });

  let submittedFlight!: SubmittedFlight;
  let reservationSummary!: ReservationSummary;
  await step('Step 9: Select and reserve the cheapest flight', async () => {
    submittedFlight = await resultsPage.selectFlight(cheapestFlight.rowIndex);
    await expect(page).toHaveURL(/purchase\.php/);
    expect.soft(submittedFlight, 'The cheapest flight must be the flight submitted for purchase').toEqual({
      flightNumber: cheapestFlight.flightNumber,
      airline: cheapestFlight.airline,
      price: cheapestFlight.submittedPrice,
      fromPort: DEPARTURE_CITY,
      toPort: DESTINATION_CITY,
    });

    reservationSummary = await purchasePage.getReservationSummary();
    const reservedPrice = parseCurrencyAmount(reservationSummary.price, FARE_CURRENCY);
    const feesAndTaxes = parseCurrencyAmount(reservationSummary.feesAndTaxes, FARE_CURRENCY);
    const totalCost = parseCurrencyAmount(reservationSummary.totalCost, FARE_CURRENCY);
    logger.info('Purchase page reservation summary', { ...reservationSummary });
    expect.soft(reservationSummary.airline, 'Purchase page must show the selected airline').toBe(
      cheapestFlight.airline,
    );
    expect
      .soft(reservationSummary.flightNumber, 'Purchase page must show the selected flight number')
      .toContain(cheapestFlight.flightNumber);
    expect.soft(toCents(reservedPrice.amount), 'Purchase page price must equal the selected fare').toBe(
      toCents(cheapestFlight.price),
    );
    expect
      .soft(toCents(totalCost.amount), 'Purchase page total must equal price plus fees and taxes')
      .toBe(toCents(reservedPrice.amount) + toCents(feesAndTaxes.amount));
  });

  await step('Step 10: Enter passenger and credit card details', async () => {
    await purchasePage.enterPassengerDetails(passengerData);
    expect
      .soft(
        await purchasePage.getEnteredDetails(),
        'Every passenger and payment field must hold the entered value',
      )
      .toEqual(passengerData);
  });

  let submittedPurchaseFields: string[] = [];
  await step('Step 11: Click Purchase Flight', async () => {
    submittedPurchaseFields = await purchasePage.purchaseFlight();
    expect
      .soft(submittedPurchaseFields, 'All passenger and payment fields must be submitted')
      .toEqual(expect.arrayContaining(REQUIRED_PURCHASE_FIELDS));
  });

  await step('Step 12: Verify the confirmation page is displayed', async () => {
    await expect(page).toHaveURL(/confirmation\.php/);
    await expect(page.getByRole('heading', { name: 'Thank you for your purchase today!' })).toBeVisible();
  });

  let confirmation!: BookingConfirmation;
  await step('Step 13: Capture booking ID, amount and masked card number', async () => {
    confirmation = await confirmationPage.getBookingConfirmation();
    const reportedConfirmation = { ...confirmation, cardNumber: maskCardNumber(confirmation.cardNumber) };
    logger.info('Booking confirmation', reportedConfirmation);
    await testInfo.attach('booking-confirmation.json', {
      body: JSON.stringify(reportedConfirmation, null, 2),
      contentType: 'application/json',
    });
    expect.soft(
      isMaskedCardNumber(confirmation.cardNumber),
      'The confirmation must mask the card number except the last four digits',
    ).toBe(true);
    expect.soft(
      confirmation.cardNumber.slice(-4),
      'The masked card number must end with the entered card digits',
    ).toBe(passengerData.creditCardNumber.slice(-4));
  });

  await step('Step 14: Validate the booking ID is generated', async () => {
    expect.soft(confirmation.bookingId, 'Validation 3: a numeric booking ID must be generated').toMatch(/^\d+$/);
  });

  await step('Step 15: Validate the amount matches the selected flight price', async () => {
    expect.soft(confirmation.amount, 'Confirmed amount must be "<amount> <ISO currency>"').toMatch(
      /^\d+(?:\.\d{1,2})?\s+[A-Z]{3}$/,
    );
    const confirmedAmount = parseCurrencyAmount(confirmation.amount);
    const amountMatchesSelectedFare =
      confirmedAmount.currency === cheapestFlight.currency &&
      toCents(confirmedAmount.amount) === toCents(cheapestFlight.price);

    const fareTrail = {
      selectedFlight: {
        flightNumber: cheapestFlight.flightNumber,
        airline: cheapestFlight.airline,
        displayedPrice: cheapestFlight.displayedPrice,
        amount: cheapestFlight.price,
        currency: cheapestFlight.currency,
      },
      submittedToPurchasePage: submittedFlight,
      purchasePageShows: reservationSummary,
      fareSubmittedToConfirmation: submittedPurchaseFields.includes('price'),
      confirmationShows: {
        amount: confirmation.amount,
        parsedAmount: confirmedAmount,
        status: confirmation.status,
        expiration: confirmation.expiration,
      },
      enteredExpiration: `${passengerData.creditCardMonth}/${passengerData.creditCardYear}`,
      amountMatchesSelectedFare,
    };
    await testInfo.attach('fare-trail.json', {
      body: JSON.stringify(fareTrail, null, 2),
      contentType: 'application/json',
    });
    if (!amountMatchesSelectedFare) {
      logger.warn('Confirmed amount differs from the selected fare', fareTrail);
    }

    expect.soft(confirmedAmount.amount, 'Confirmed amount must be positive').toBeGreaterThan(0);
    expect.soft(
      confirmedAmount.currency,
      `Confirmed currency must match the fare currency ("$" is normalised to ${FARE_CURRENCY})`,
    ).toBe(cheapestFlight.currency);
    expect.soft(
      toCents(confirmedAmount.amount),
      `Validation 4: confirmed amount (${confirmation.amount}) must equal the selected fare (${cheapestFlight.displayedPrice})`,
    ).toBe(toCents(cheapestFlight.price));
  });

  await step('Fail the test if any soft assertion failed', async () => {
    const softFailures = testInfo.errors.map((error) => error.message ?? String(error.value));
    if (softFailures.length > 0) {
      logger.error('Soft assertion failures', { count: softFailures.length, softFailures });
    }
    expect(softFailures, 'All soft assertions must pass').toEqual([]);
  });
});

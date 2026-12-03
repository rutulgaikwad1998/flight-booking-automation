import { faker } from '@faker-js/faker';

export interface PassengerDetails {
  name: string;
  nameOnCard: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  cardType: string;
  creditCardNumber: string;
  creditCardMonth: string;
  creditCardYear: string;
}

export function createPassengerData(): PassengerDetails {
  const expirationDate = faker.date.future({ years: 5 });
  const name = faker.person.fullName();

  return {
    name,
    nameOnCard: name,
    address: faker.location.streetAddress(),
    city: faker.location.city(),
    state: faker.location.state({ abbreviated: true }),
    zipCode: faker.location.zipCode('#####'),
    cardType: 'visa',
    creditCardNumber: '1111',
    creditCardMonth: String(expirationDate.getMonth() + 1).padStart(2, '0'),
    creditCardYear: String(expirationDate.getFullYear()),
  };
}

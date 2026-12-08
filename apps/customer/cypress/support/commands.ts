/// <reference types="cypress" />

export interface MockCustomerProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  pricingType: "BY_WEIGHT_KG" | "BY_WEIGHT_G" | "BY_PIECE";
  category: string;
  imageUrl: string | null;
  isAvailable: boolean;
  deletedAt: string | null;
}

declare global {
  namespace Cypress {
    interface Chainable {
      seedCustomerSession(): Chainable<void>;
      mockCustomerApi(options?: {
        products?: MockCustomerProduct[];
        activeOrderStatus?:
          | "PENDING_KITCHEN"
          | "IN_PREPARATION"
          | "READY_FOR_PICKUP"
          | "OUT_FOR_DELIVERY"
          | "DELIVERED";
      }): Chainable<void>;
    }
  }
}

export const CUSTOMER_PRODUCTS: MockCustomerProduct[] = [
  {
    id: "prod-carnitas-kg",
    name: "Carnitas de Cerdo (por kg)",
    description: "Carnitas tradicionales de San Miguel de Allende",
    price: 289,
    pricingType: "BY_WEIGHT_KG",
    category: "Carnitas",
    imageUrl: null,
    isAvailable: true,
    deletedAt: null,
  },
  {
    id: "prod-gordita",
    name: "Gorditas de Migajas",
    description: "Gorditas de maíz doradas al comal",
    price: 30,
    pricingType: "BY_PIECE",
    category: "Antojitos",
    imageUrl:
      "https://rmgtaw3ajbpay1ae.public.blob.vercel-storage.com/cortes/corte-1795157329732-af164c8ec62a.webp",
    isAvailable: true,
    deletedAt: null,
  },
  {
    id: "prod-taco",
    name: "Taco de Carnitas",
    description: "Taco recién servido con cilantro y cebolla",
    price: 28,
    pricingType: "BY_PIECE",
    category: "Tacos",
    imageUrl: null,
    isAvailable: true,
    deletedAt: null,
  },
  {
    id: "prod-chicharron",
    name: "Orden de Chicharrón Prebocado (por kg)",
    description: "Chicharrón crujiente del cazo",
    price: 249,
    pricingType: "BY_WEIGHT_KG",
    category: "Chicharrón",
    imageUrl: null,
    isAvailable: true,
    deletedAt: null,
  },
];

Cypress.Commands.add("seedCustomerSession", () => {
  cy.window().then((win) => {
    win.localStorage.setItem(
      "bautistago-customer-auth",
      JSON.stringify({
        user: {
          id: "cust-100",
          name: "Alexis Peralta",
          email: "alexis@bautistago.mx",
          role: "CUSTOMER",
          phone: "4151234567",
        },
        tokens: {
          accessToken: "mock-customer-access-token",
          refreshToken: "mock-customer-refresh-token",
        },
      })
    );
  });
});

Cypress.Commands.add("mockCustomerApi", (options = {}) => {
  const products = options.products ?? CUSTOMER_PRODUCTS;
  const orderStatus = options.activeOrderStatus ?? "PENDING_KITCHEN";

  cy.intercept("GET", "**/api/auth/me", {
    statusCode: 200,
    body: {
      id: "cust-100",
      name: "Alexis Peralta",
      email: "alexis@bautistago.mx",
      role: "CUSTOMER",
      phone: "4151234567",
      isActive: true,
    },
  }).as("getMe");

  cy.intercept("GET", "**/api/products*", {
    statusCode: 200,
    body: products,
  }).as("getProducts");

  cy.intercept("GET", "**/api/orders/my-history*", {
    statusCode: 200,
    body: {
      data: [
        {
          id: "ord-cust-1",
          orderNumber: "BG-501",
          orderType: "DELIVERY",
          customerId: "cust-100",
          deliveryAddress: "Calle Hidalgo #45, Centro, San Miguel de Allende",
          deliveryLat: 20.9145,
          deliveryLng: -100.7452,
          status: orderStatus,
          items: [
            {
              productId: "prod-gordita",
              quantity: 2,
              unitPriceSnapshot: 30,
              subtotal: 60,
              notes: "Sin cebolla",
              pricingTypeSnapshot: "BY_PIECE",
            },
          ],
          subtotal: 60,
          deliveryFee: 25,
          total: 85,
          driverId: orderStatus === "OUT_FOR_DELIVERY" ? "drv-1" : null,
          version: 1,
          createdAt: new Date().toISOString(),
        },
      ],
      total: 1,
      page: 1,
      totalPages: 1,
    },
  }).as("getMyHistory");
});

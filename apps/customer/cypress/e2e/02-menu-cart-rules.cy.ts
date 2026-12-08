import { CUSTOMER_PRODUCTS } from "../support/commands";

describe("Cliente Web — Menú, Imágenes, Complementos y Desabasto (CP-C03 a CP-C05)", () => {
  it("CP-C03: Muestra imágenes del backend y filtra correctamente por categoría", () => {
    cy.mockCustomerApi();
    cy.visit("/", {
      onBeforeLoad(win) {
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
      },
    });

    cy.wait("@getProducts");
    cy.contains("Gorditas de Migajas").should("be.visible");
    cy.get('img[src*="vercel-storage.com"]').should("exist");

    cy.contains("Tacos").click();
    cy.contains("Taco de Carnitas").should("be.visible");
    cy.contains("Orden de Chicharrón").should("not.exist");
    cy.screenshot("CP-C03-menu-imagenes-filtro");
  });

  it("CP-C04: Oculta la opción de tortillas en complementos para tacos, tortas y gorditas", () => {
    cy.mockCustomerApi();
    cy.visit("/", {
      onBeforeLoad(win) {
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
      },
    });

    cy.wait("@getProducts");
    cy.contains("+ Agregar").first().click();

    cy.contains("Complementos incluidos").should("be.visible");
    cy.contains("Salsa Verde de Aguacate").should("be.visible");
    cy.contains("Tortillas de comal calientitas").should("not.exist");
    cy.screenshot("CP-C04-sin-tortillas-gordita");
  });

  it("CP-C05: Bloquea venta de tacos, tortas y gorditas cuando se agotan las carnitas base", () => {
    const outOfStockProducts = CUSTOMER_PRODUCTS.map((p) =>
      p.name.toLowerCase().includes("carnitas") ||
      p.name.toLowerCase().includes("gordita") ||
      p.name.toLowerCase().includes("taco")
        ? { ...p, isAvailable: false }
        : p
    );

    cy.mockCustomerApi({ products: outOfStockProducts });
    cy.visit("/", {
      onBeforeLoad(win) {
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
      },
    });

    cy.wait("@getProducts");
    cy.contains("Cazo de Carnitas Agotado").should("be.visible");
    cy.contains("AGOTADO · SIN CARNITAS").should("be.visible");
    cy.contains("Agotado").should("be.visible");
    cy.screenshot("CP-C05-desabasto-carnitas");
  });
});

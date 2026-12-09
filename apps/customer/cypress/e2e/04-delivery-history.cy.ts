describe("Cliente Web — Confirmación de Entrega e Historial Paginado (CP-C09 y CP-C10)", () => {
  const authPayload = JSON.stringify({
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
  });

  const deliveredOrder = {
    id: "ord-cust-delivered",
    orderNumber: "BG-502",
    orderType: "DELIVERY",
    customerId: "cust-100",
    deliveryAddress: "Calle Hidalgo #45, Centro, San Miguel de Allende",
    deliveryLat: 20.9145,
    deliveryLng: -100.7452,
    status: "DELIVERED",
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
    driverId: "drv-1",
    version: 3,
    createdAt: new Date().toISOString(),
  };

  const inRouteOrder = {
    id: "ord-cust-route",
    orderNumber: "BG-501",
    orderType: "DELIVERY",
    customerId: "cust-100",
    deliveryAddress: "1o. de Mayo 68, Ignacio Ramirez, San Miguel de Allende",
    deliveryLat: 20.9072,
    deliveryLng: -100.7235,
    status: "OUT_FOR_DELIVERY",
    items: [
      {
        productId: "prod-taco",
        quantity: 3,
        unitPriceSnapshot: 28,
        subtotal: 84,
        notes: "",
        pricingTypeSnapshot: "BY_PIECE",
      },
    ],
    subtotal: 84,
    deliveryFee: 25,
    total: 109,
    driverId: "drv-1",
    version: 2,
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  };

  it("CP-C09 (RF8): Muestra confirmación de entrega cuando el pedido pasa a DELIVERED", () => {
    cy.mockCustomerApi({ activeOrderStatus: "DELIVERED" });
    cy.intercept("GET", "**/api/orders/my-history*", {
      statusCode: 200,
      body: {
        data: [deliveredOrder],
        total: 1,
        page: 1,
        totalPages: 1,
      },
    }).as("getDeliveredHistory");

    cy.visit("/", {
      onBeforeLoad(win) {
        win.localStorage.setItem("bautistago-customer-auth", authPayload);
      },
    });

    cy.wait("@getProducts");
    cy.contains("Historial").click();
    cy.wait("@getDeliveredHistory");

    cy.contains("#BG-502").click();
    cy.contains("¡Pedido entregado!").should("be.visible");
    cy.contains("Entregado en tu domicilio").should("be.visible");
    cy.contains("Entregado y Cobrado").should("be.visible");
    cy.contains("Productos del pedido").should("be.visible");
    cy.contains("Gorditas de Migajas").should("be.visible");
    cy.contains("No hay pedidos aún").should("not.exist");
    cy.screenshot("CP-C09-confirmacion-entrega");
  });

  it("Muestra detalle de producto para pedido CANCELLED sin mandar a pantalla vacía", () => {
    const cancelledOrder = {
      ...deliveredOrder,
      id: "ord-cust-cancelled",
      orderNumber: "BG-503",
      status: "CANCELLED",
    };

    cy.mockCustomerApi({ activeOrderStatus: "PENDING_KITCHEN" });
    cy.intercept("GET", "**/api/orders/my-history*", {
      statusCode: 200,
      body: {
        data: [cancelledOrder],
        total: 1,
        page: 1,
        totalPages: 1,
      },
    }).as("getCancelledHistory");

    cy.visit("/", {
      onBeforeLoad(win) {
        win.localStorage.setItem("bautistago-customer-auth", authPayload);
      },
    });

    cy.wait("@getProducts");
    cy.contains("Historial").click();
    cy.wait("@getCancelledHistory");

    cy.contains("#BG-503").click();
    cy.contains("Pedido cancelado").should("be.visible");
    cy.contains("Productos del pedido").should("be.visible");
    cy.contains("Gorditas de Migajas").should("be.visible");
    cy.contains("No hay pedidos aún").should("not.exist");
  });

  it("CP-C10 (RF9): Consulta historial de pedidos con paginación y abre detalle", () => {
    cy.mockCustomerApi({ activeOrderStatus: "OUT_FOR_DELIVERY" });
    cy.intercept("GET", "**/api/orders/my-history*", (req) => {
      expect(req.url).to.include("page=1");
      expect(req.url).to.include("limit=20");
      req.reply({
        statusCode: 200,
        body: {
          data: [deliveredOrder, inRouteOrder],
          total: 2,
          page: 1,
          totalPages: 1,
        },
      });
    }).as("getPaginatedHistory");

    cy.visit("/", {
      onBeforeLoad(win) {
        win.localStorage.setItem("bautistago-customer-auth", authPayload);
      },
    });

    cy.wait("@getProducts");
    cy.contains("Historial").click();
    cy.wait("@getPaginatedHistory");

    cy.contains("Mis Pedidos Anteriores").should("be.visible");
    cy.contains("#BG-502").should("be.visible");
    cy.contains("DELIVERED").should("be.visible");
    cy.contains("#BG-501").should("be.visible");
    cy.contains("OUT_FOR_DELIVERY").should("be.visible");
    cy.screenshot("CP-C10-historial-pedidos-paginado");
  });
});

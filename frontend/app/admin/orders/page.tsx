
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

type OrderItem = {
  bikeId: string;
  bikeName: string;
  quantity: number;
  unitPrice: number;
  total: number;
};

type Order = {
  _id: string;
  stripeSessionId?: string;

  customerName: string;
  customerEmail: string;
  customerPhone?: string;

  bikeName: string;
  items?: OrderItem[];
  totalItems?: number;

  subtotal?: number;
  discountAmount?: number;
  amountTotal: number;
  shippingPrice?: number;
  currency?: string;

  deliveryMethod?: "pickup" | "shipping" | "delivery";
  deliveryAddress?: string;
  shippingLabel?: string;

  shippingAddress?: {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    postal_code?: string;
    country?: string;
  };

  paymentStatus?: string;
  status?: string;
  orderStatus?: string;
  stockDeducted?: boolean;

  createdAt: string;
};

function formatMoney(amount: number) {
  return Number(amount || 0).toLocaleString("en-AU", {
    style: "currency",
    currency: "AUD",
  });
}

function getOrderStatus(order: Order) {
  return order.status || order.orderStatus || "paid";
}

function getPaymentStatus(order: Order) {
  if (!order.items?.length) {
    const status = getOrderStatus(order);

    if (
      ["paid", "processing", "ready_for_pickup",
       "shipped", "delivered"].includes(status)
    ) {
      return "paid";
    }
  }

  return order.paymentStatus || "unknown";
}

function getDeliveryLabel(order: Order) {
  if (order.deliveryMethod === "pickup") {
    return "Local Pickup - Fully Assembled";
  }

  if (order.deliveryMethod === "shipping") {
    return "Delivery in a Box";
  }

  if (order.deliveryMethod === "delivery") {
    return order.shippingLabel || "Delivery";
  }

  return "Not specified";
}

function getAddress(order: Order) {
  if (order.deliveryAddress) {
    return order.deliveryAddress;
  }

  const address = order.shippingAddress;

  if (!address) return "";

  return [
    address.line1,
    address.line2,
    address.city,
    address.state,
    address.postalCode || address.postal_code,
    address.country,
  ]
    .filter(Boolean)
    .join(", ");
}

function getNextActions(order: Order) {
  const status = getOrderStatus(order);
  const paymentStatus = getPaymentStatus(order);

  if (paymentStatus !== "paid") return [];

  if (
    order.items?.length &&
    order.stockDeducted !== true
  ) {
    return [];
  }

  const isPickup =
    order.deliveryMethod === "pickup";

  if (status === "paid") {
    return [
      {
        status: "processing",
        label: "Start Processing",
      },
      isPickup
        ? {
            status: "ready_for_pickup",
            label: "Ready for Pickup",
          }
        : {
            status: "shipped",
            label: "Mark as Shipped",
          },
    ];
  }

  if (status === "processing") {
    return [
      isPickup
        ? {
            status: "ready_for_pickup",
            label: "Ready for Pickup",
          }
        : {
            status: "shipped",
            label: "Mark as Shipped",
          },
    ];
  }

  if (
    isPickup &&
    status === "ready_for_pickup"
  ) {
    return [
      {
        status: "collected",
        label: "Mark as Collected",
      },
    ];
  }

  if (!isPickup && status === "shipped") {
    return [
      {
        status: "delivered",
        label: "Mark as Delivered",
      },
    ];
  }

  return [];
}

function getStatusColor(status: string) {
  switch (status) {
    case "paid":
    case "shipped":
    case "delivered":
    case "ready_for_pickup":
      return "bg-green-500/15 text-green-300";

    case "processing":
      return "bg-blue-500/15 text-blue-300";

    case "cancelled":
    case "failed":
    case "refunded":
      return "bg-red-500/15 text-red-300";

    default:
      return "bg-yellow-500/15 text-yellow-300";
  }
}

export default function OrdersPage() {
  const router = useRouter();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const API_URL = process.env.NEXT_PUBLIC_API_URL as string;

  const fetchOrders = async () => {
    try {
      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("adminToken");

      if (!token) {
        router.push("/admin/login");
        return;
      }

      const res = await fetch(`${API_URL}/api/orders`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }

      if (!res.ok) {
        toast.error(data.message || "Failed to fetch orders");
        return;
      }

      setOrders(
        Array.isArray(data)
          ? data.sort(
              (a: Order, b: Order) =>
                new Date(b.createdAt).getTime() -
                new Date(a.createdAt).getTime()
            )
          : []
      );
    } catch (error) {
      console.error(error);
      toast.error("Error loading orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  
const handleUpdateStatus = async (
  id: string,
  status: string
) => {
  try {
    setUpdatingId(id);

    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("adminToken");

    if (!token) {
      router.push("/admin/login");
      return;
    }

    const res = await fetch(
      `${API_URL}/api/orders/${id}/status`,
      {
        method: "PUT",

        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },

        body: JSON.stringify({ status }),
      }
    );

    const data = await res.json();

    if (!res.ok) {
      toast.error(
        data.message || "Failed to update order"
      );
      return;
    }

    toast.success(
      `Order updated: ${status.replace(/_/g, " ")}`
    );

    if (data.emailSent === false) {
      toast.warning(
        "Order updated, but the customer email could not be sent."
      );
    }

    await fetchOrders();

  } catch (error) {
    console.error(error);
    toast.error("Error updating order");

  } finally {
    setUpdatingId(null);
  }
};


  const revenue = orders
    .filter((order) => getPaymentStatus(order) === "paid")
    .reduce((sum, order) => sum + Number(order.amountTotal || 0), 0);

  const toFulfil = orders.filter(
    (order) =>
      getPaymentStatus(order) === "paid" &&
      ["paid", "processing", "ready_for_pickup"].includes(
        getOrderStatus(order)
      )
  ).length;

  const filteredOrders = orders.filter((order) => {
    const query = search.trim().toLowerCase();

    const searchableText = [
      order._id,
      order.customerName,
      order.customerEmail,
      order.customerPhone,
      order.bikeName,
      ...(order.items || []).map((item) => item.bikeName),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchableText.includes(query);

    const matchesFilter =
      filter === "all" ||
      getOrderStatus(order) === filter ||
      order.deliveryMethod === filter;

    return matchesSearch && matchesFilter;
  });

  return (
    <main className="min-h-screen bg-black px-4 py-24 text-white sm:px-6">

      {/* NAVIGATION */}

      <div className="fixed left-0 top-0 z-50 flex w-full items-center justify-between border-b border-white/10 bg-black/90 px-4 py-3 backdrop-blur-md">

        <button
          onClick={() => router.push("/admin")}
          className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white"
        >
          Admin
        </button>

        <button
          onClick={() => router.back()}
          className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white"
        >
          Back
        </button>

        <button
          onClick={() => router.push("/")}
          className="rounded-full bg-yellow-400 px-4 py-2 text-sm font-semibold text-black"
        >
          Website
        </button>

      </div>

      <div className="mx-auto max-w-7xl">

        <h1 className="text-4xl font-bold">Orders</h1>

        <p className="mt-3 text-white/60">
          Manage shop orders, local pickups and deliveries.
        </p>

        {/* SUMMARY */}

        <div className="mt-8 grid gap-4 sm:grid-cols-3">

          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <p className="text-sm text-white/50">
              Total Orders
            </p>

            <p className="mt-3 text-3xl font-bold">
              {orders.length}
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <p className="text-sm text-white/50">
              Paid Revenue
            </p>

            <p className="mt-3 text-3xl font-bold text-green-400">
              {formatMoney(revenue)}
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <p className="text-sm text-white/50">
              To Fulfil
            </p>

            <p className="mt-3 text-3xl font-bold text-yellow-400">
              {toFulfil}
            </p>
          </div>

        </div>

        {/* SEARCH AND FILTERS */}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">

          <input
            type="search"
            placeholder="Search customer, product or order..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-white outline-none focus:border-yellow-400"
          />

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-2xl border border-white/10 bg-neutral-900 px-5 py-4 text-white"
          >
            <option value="all">All Orders</option>
            <option value="paid">Paid</option>
            <option value="processing">Processing</option>
            <option value="ready_for_pickup">Ready for Pickup</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
            <option value="pickup">Local Pickup</option>
            <option value="shipping">Delivery in a Box</option>
            <option value="delivery">Previous Deliveries</option>
          </select>

          <button
            onClick={fetchOrders}
            className="rounded-2xl border border-white/10 bg-white/5 px-6 py-4 font-semibold"
          >
            Refresh
          </button>

        </div>

        {/* ORDERS */}

        {loading ? (
          <div className="mt-10 text-white/50">
            Loading orders...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-white/10 bg-white/5 p-10 text-center text-white/50">
            No orders found.
          </div>
        ) : (
          <div className="mt-8 space-y-5">

            {filteredOrders.map((order) => {
              const status = getOrderStatus(order);
              const paymentStatus = getPaymentStatus(order);
              const expanded = expandedId === order._id;
              const hasItems = Boolean(order.items?.length);

              const totalItems = hasItems
                ? order.items!.reduce(
                    (sum, item) => sum + item.quantity,
                    0
                  )
                : order.totalItems || 1;

              return (
                <article
                  key={order._id}
                  className="overflow-hidden rounded-3xl border border-white/10 bg-white/5"
                >

                  {/* ORDER HEADER */}

                  <div className="p-5 sm:p-7">

                    <div className="flex flex-wrap items-start justify-between gap-4">

                      <div>
                        <p className="text-xs uppercase tracking-widest text-white/40">
                          Order #{order._id.slice(-8).toUpperCase()}
                        </p>

                        <h2 className="mt-2 text-xl font-bold">
                          {order.customerName}
                        </h2>

                        <p className="mt-1 text-sm text-white/50">
                          {new Date(order.createdAt).toLocaleDateString("en-AU")}
                        </p>
                      </div>

                      <div className="text-right">

                        <p className="text-2xl font-bold">
                          {formatMoney(order.amountTotal)}
                        </p>

                        <span
                          className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-bold uppercase ${getStatusColor(status)}`}
                        >
                          {status.replace(/_/g, " ")}
                        </span>

                      </div>

                    </div>

                    {/* PRODUCT SUMMARY */}

                    <div className="mt-5 space-y-2">

                      {hasItems ? (
                        order.items!.map((item, index) => (
                          <div
                            key={`${item.bikeId}-${index}`}
                            className="flex justify-between gap-4 text-sm"
                          >
                            <span className="text-white/80">
                              {item.bikeName}
                              <span className="ml-2 text-yellow-400">
                                × {item.quantity}
                              </span>
                            </span>

                            <span>
                              {formatMoney(item.total)}
                            </span>
                          </div>
                        ))
                      ) : (
                        <p className="text-white/80">
                          {order.bikeName}
                        </p>
                      )}

                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-3">

                      <span className="rounded-full bg-white/10 px-3 py-2 text-xs">
                        {totalItems} {totalItems === 1 ? "item" : "items"}
                      </span>

                      <span className="rounded-full bg-white/10 px-3 py-2 text-xs">
                        {getDeliveryLabel(order)}
                      </span>

                      {hasItems && order.stockDeducted === true && (
                        <span className="rounded-full bg-green-500/15 px-3 py-2 text-xs text-green-300">
                          Stock Updated
                        </span>
                      )}

                    </div>

                    {hasItems && order.stockDeducted === false && (
                      <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                        Action required: stock has not been deducted.
                        Review product availability before fulfilling this order.
                      </div>
                    )}

                    {/* ACTION BUTTONS */}

                    <div className="mt-6 flex flex-wrap gap-3">

                      <button
                        onClick={() =>
                          setExpandedId(expanded ? null : order._id)
                        }
                        className="rounded-full border border-white/20 px-5 py-3 text-sm font-semibold transition hover:bg-white/10"
                      >
                        {expanded ? "Hide Details" : "View Details"}
                      </button>

                      
{getNextActions(order).map((action) => (
  <button
    key={action.status}
    onClick={() =>
      handleUpdateStatus(
        order._id,
        action.status
      )
    }
    disabled={updatingId !== null}
    className={`rounded-full px-5 py-3 text-sm font-semibold transition disabled:opacity-50 ${
      action.status === "processing"
        ? "border border-white/20 bg-white/10 text-white hover:bg-white/20"
        : "bg-yellow-400 text-black hover:bg-yellow-300"
    }`}
  >
    {updatingId === order._id
      ? "Updating..."
      : action.label}
  </button>
))}


                    </div>

                  </div>

                  {/* EXPANDED DETAILS */}

                  {expanded && (
                    <div className="grid gap-8 border-t border-white/10 bg-black/20 p-5 sm:p-7 lg:grid-cols-3">

                      {/* CUSTOMER */}

                      <section className="space-y-3">

                        <h3 className="font-bold uppercase tracking-wider text-yellow-400">
                          Customer
                        </h3>

                        <div>
                          <p className="text-xs text-white/40">
                            Full Name
                          </p>
                          <p>{order.customerName}</p>
                        </div>

                        <div>
                          <p className="text-xs text-white/40">
                            Email
                          </p>

                          <a
                            href={`mailto:${order.customerEmail}`}
                            className="break-all hover:underline"
                          >
                            {order.customerEmail}
                          </a>
                        </div>

                        <div>
                          <p className="text-xs text-white/40">
                            Phone
                          </p>

                          {order.customerPhone ? (
                            <a
                              href={`tel:${order.customerPhone}`}
                              className="hover:underline"
                            >
                              {order.customerPhone}
                            </a>
                          ) : (
                            <p>Not provided</p>
                          )}
                        </div>

                      </section>

                      {/* DELIVERY */}

                      <section className="space-y-3">

                        <h3 className="font-bold uppercase tracking-wider text-yellow-400">
                          Delivery
                        </h3>

                        <p>{getDeliveryLabel(order)}</p>

                        {order.deliveryMethod === "pickup" ? (
                          <p className="text-sm text-white/60">
                            Customer will collect the order locally.
                            Bikes must be fully assembled.
                          </p>
                        ) : (
                          <div>
                            <p className="text-xs text-white/40">
                              Shipping Address
                            </p>

                            <p className="mt-1">
                              {getAddress(order) || "Not provided"}
                            </p>
                          </div>
                        )}

                        <div>
                          <p className="text-xs text-white/40">
                            Shipping Cost
                          </p>

                          <p>
                            {order.shippingPrice === undefined
                              ? "Not recorded"
                              : order.shippingPrice > 0
                              ? formatMoney(order.shippingPrice)
                              : "FREE"}
                          </p>
                        </div>

                      </section>

                      {/* PAYMENT */}

                      <section className="space-y-3">

                        <h3 className="font-bold uppercase tracking-wider text-yellow-400">
                          Payment
                        </h3>

                        <div className="flex justify-between gap-3">
                          <span className="text-white/50">
                            Subtotal
                          </span>

                          <span>
                            {order.subtotal === undefined
                              ? "Not recorded"
                              : formatMoney(order.subtotal)}
                          </span>
                        </div>

                        <div className="flex justify-between gap-3">
                          <span className="text-white/50">
                            Discount
                          </span>

                          <span className="text-green-400">
                            -{formatMoney(order.discountAmount || 0)}
                          </span>
                        </div>

                        <div className="flex justify-between gap-3">
                          <span className="text-white/50">
                            Shipping
                          </span>

                          <span>
                            {formatMoney(order.shippingPrice || 0)}
                          </span>
                        </div>

                        <div className="border-t border-white/10 pt-3">

                          <div className="flex justify-between gap-3 text-lg font-bold">
                            <span>Total</span>
                            <span>
                              {formatMoney(order.amountTotal)}
                            </span>
                          </div>

                        </div>

                        <p
                          className={`text-sm uppercase ${
                            paymentStatus === "paid"
                              ? "text-green-400"
                              : "text-yellow-400"
                          }`}
                        >
                          Payment: {paymentStatus}
                        </p>

                      </section>

                    </div>
                  )}

                </article>
              );
            })}

          </div>
        )}

      </div>

    </main>
  );
}

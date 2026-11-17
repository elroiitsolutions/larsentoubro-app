import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import {
  FileText,
  Copy,
  Truck,
  RotateCcw,
  RefreshCw,
  ArrowLeftRight,
  Package,
  ChevronRight,
  Compass,
} from "lucide-react-native";
import { ChallanRecord } from "../types";
import { Card } from "@/components/ui/Card";
import { useAppTheme } from "@/context/ThemeContext";

interface ChallanCardProps {
  challan: ChallanRecord;
  onPress: () => void;
}

function formatChallanDate(dateStr?: string): string {
  if (!dateStr) return "N/A";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = d.getUTCDate().toString().padStart(2, "0");
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const month = months[d.getUTCMonth()];
    const year = d.getUTCFullYear();
    const hours = d.getUTCHours().toString().padStart(2, "0");
    const minutes = d.getUTCMinutes().toString().padStart(2, "0");
    return `${day} ${month} ${year} • ${hours}:${minutes} UTC`;
  } catch {
    return dateStr;
  }
}

export const ChallanCard: React.FC<ChallanCardProps> = ({ challan, onPress }) => {
  const { isDark } = useAppTheme();

  const isScrap =
    challan.challanType?.toLowerCase() === "scrap" ||
    challan.type?.toLowerCase() === "scrap" ||
    challan.isScrapDC === true ||
    challan.challanNumber?.startsWith("SDC") ||
    challan.challanNumber?.startsWith("SC");

  const isTransfer =
    challan.challanType?.toLowerCase() === "transfer" ||
    challan.type?.toLowerCase() === "transfer" ||
    challan.challanNumber?.startsWith("STC") ||
    challan.challanNumber?.startsWith("TC");

  const isReturn =
    challan.challanType?.toLowerCase() === "return" ||
    challan.type?.toLowerCase() === "return" ||
    challan.challanNumber?.startsWith("RC");

  const isDelivery = !isScrap && !isTransfer && !isReturn;

  const isCompleted =
    challan.status?.toLowerCase() === "completed" ||
    challan.status?.toLowerCase() === "returned" ||
    challan.status?.toLowerCase() === "closed";

  // Type Badge configuration
  const typeBadge = isScrap
    ? {
        label: "Scrap (SDC)",
        bg: isDark ? "rgba(225, 29, 72, 0.15)" : "#FFF1F2",
        border: isDark ? "rgba(225, 29, 72, 0.3)" : "#FECDD3",
        text: "#E11D48",
      }
    : isTransfer
    ? {
        label: "Transfer (STC)",
        bg: isDark ? "rgba(217, 119, 6, 0.15)" : "#FFFBEB",
        border: isDark ? "rgba(217, 119, 6, 0.3)" : "#FDE68A",
        text: "#D97706",
      }
    : isReturn
    ? {
        label: "Return (RC)",
        bg: isDark ? "rgba(5, 150, 105, 0.15)" : "#ECFDF5",
        border: isDark ? "rgba(5, 150, 105, 0.3)" : "#A7F3D0",
        text: "#059669",
      }
    : {
        label: "Delivery (DC)",
        bg: isDark ? "rgba(37, 99, 235, 0.15)" : "#EFF6FF",
        border: isDark ? "rgba(37, 99, 235, 0.3)" : "#BFDBFE",
        text: "#2563EB",
      };

  // Header icon style
  const iconConfig = isScrap
    ? {
        bg: isDark ? "rgba(225, 29, 72, 0.15)" : "#FFF1F2",
        border: isDark ? "rgba(225, 29, 72, 0.25)" : "#FFE4E6",
        color: "#E11D48",
        Icon: FileText,
      }
    : isTransfer
    ? {
        bg: isDark ? "rgba(217, 119, 6, 0.15)" : "#FFFBEB",
        border: isDark ? "rgba(217, 119, 6, 0.25)" : "#FEF3C7",
        color: "#D97706",
        Icon: ArrowLeftRight,
      }
    : isReturn
    ? {
        bg: isDark ? "rgba(5, 150, 105, 0.15)" : "#ECFDF5",
        border: isDark ? "rgba(5, 150, 105, 0.25)" : "#D1FAE5",
        color: "#059669",
        Icon: RefreshCw,
      }
    : {
        bg: isDark ? "rgba(37, 99, 235, 0.15)" : "#EFF6FF",
        border: isDark ? "rgba(37, 99, 235, 0.25)" : "#DBEAFE",
        color: "#2563EB",
        Icon: Truck,
      };

  // Extract source & destination for Transfer Challans
  let transferSource = challan.storeName || "Origin Store";
  let transferDest = challan.vendor?.name || "Destination Store";
  if (isTransfer && challan.remarks) {
    const match = challan.remarks.match(/Transfer from (.*?) to (.*)/i);
    if (match) {
      transferSource = match[1]?.trim() || transferSource;
      transferDest = match[2]?.trim() || transferDest;
    }
  }

  const lineItemsCount = challan.items?.length || 0;
  const dispatchedCount = challan.toolCount || lineItemsCount || 0;
  const returnedCount = challan.returnedCount ?? (isCompleted ? dispatchedCount : 0);

  const vendorName =
    challan.vendor?.name ||
    challan.subcontractorName ||
    challan.storeName ||
    "L&T Vendor";
  const vendorCode =
    challan.vendor?.vendorCode ||
    challan.vendorCode ||
    (challan.vendor as any)?.code ||
    null;

  return (
    <Card
      style={{
        backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: isDark ? "#2E2E33" : "#F1F5F9",
        padding: 14,
        marginBottom: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 3,
        elevation: 1,
      }}
    >
      <TouchableOpacity activeOpacity={0.75} onPress={onPress}>
        {/* Header: Icon, Number, Type Badge & Status */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              flex: 1,
              marginRight: 8,
            }}
          >
            {/* Squircle Type Icon */}
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                backgroundColor: iconConfig.bg,
                borderWidth: 1,
                borderColor: iconConfig.border,
                alignItems: "center",
                justifyContent: "center",
                marginRight: 10,
              }}
            >
              <iconConfig.Icon size={18} color={iconConfig.color} />
            </View>

            {/* Challan Number + Badge + Date */}
            <View style={{ flex: 1 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 6,
                }}
              >
                <Text
                  style={{
                    fontSize: 14.5,
                    fontWeight: "700",
                    color: isDark ? "#FFFFFF" : "#0F172A",
                  }}
                  numberOfLines={1}
                >
                  {challan.challanNumber || `CH-${challan._id.substring(0, 6)}`}
                </Text>

                <View
                  style={{
                    backgroundColor: typeBadge.bg,
                    borderWidth: 1,
                    borderColor: typeBadge.border,
                    borderRadius: 6,
                    paddingHorizontal: 6,
                    paddingVertical: 1.5,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: "700",
                      color: typeBadge.text,
                    }}
                  >
                    {typeBadge.label}
                  </Text>
                </View>
              </View>

              <Text
                style={{
                  fontSize: 10.5,
                  color: "#94A3B8",
                  marginTop: 2,
                  fontWeight: "500",
                }}
              >
                {formatChallanDate(challan.challanDate || challan.createdAt)}
              </Text>
            </View>
          </View>

          {/* Status Badge */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              backgroundColor: isCompleted
                ? isDark
                  ? "rgba(5, 150, 105, 0.15)"
                  : "#ECFDF5"
                : isDark
                ? "rgba(37, 99, 235, 0.15)"
                : "#EFF6FF",
              borderWidth: 1,
              borderColor: isCompleted
                ? isDark
                  ? "rgba(5, 150, 105, 0.3)"
                  : "#A7F3D0"
                : isDark
                ? "rgba(37, 99, 235, 0.3)"
                : "#BFDBFE",
              borderRadius: 14,
              paddingHorizontal: 8,
              paddingVertical: 3,
            }}
          >
            <View
              style={{
                width: 5,
                height: 5,
                borderRadius: 2.5,
                backgroundColor: isCompleted ? "#059669" : "#2563EB",
              }}
            />
            <Text
              style={{
                fontSize: 10.5,
                fontWeight: "700",
                color: isCompleted ? "#059669" : "#2563EB",
              }}
            >
              {isCompleted ? "Completed" : "Active"}
            </Text>
          </View>
        </View>

        {/* Inset Details Box */}
        <View
          style={{
            backgroundColor: isDark ? "#262626" : "#F8FAFC",
            borderRadius: 12,
            padding: 10,
            marginTop: 10,
            borderWidth: 1,
            borderColor: isDark ? "#333333" : "#F1F5F9",
            gap: 8,
          }}
        >
          {isTransfer ? (
            /* Store Transfer Card Layout */
            <>
              {/* Route Header */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Compass size={13} color="#94A3B8" />
                  <Text
                    style={{
                      fontSize: 11.5,
                      color: "#64748B",
                      fontWeight: "500",
                      marginLeft: 6,
                    }}
                  >
                    Transfer Route
                  </Text>
                </View>

                <View
                  style={{
                    backgroundColor: isDark ? "rgba(217, 119, 6, 0.15)" : "#FEF3C7",
                    borderRadius: 5,
                    paddingHorizontal: 6,
                    paddingVertical: 2,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 9.5,
                      fontWeight: "800",
                      color: isDark ? "#FCD34D" : "#B45309",
                    }}
                  >
                    STORE-TRANSFER
                  </Text>
                </View>
              </View>

              {/* Source -> Destination Pills */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingVertical: 2,
                }}
              >
                <View
                  style={{
                    backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                    borderWidth: 1,
                    borderColor: isDark ? "#333333" : "#E2E8F0",
                    borderRadius: 6,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "600",
                      color: isDark ? "#FFFFFF" : "#0F172A",
                    }}
                  >
                    {transferSource}
                  </Text>
                </View>

                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "bold",
                    color: "#EA580C",
                  }}
                >
                  →
                </Text>

                <View
                  style={{
                    backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                    borderWidth: 1,
                    borderColor: isDark ? "#333333" : "#E2E8F0",
                    borderRadius: 6,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "600",
                      color: isDark ? "#FFFFFF" : "#0F172A",
                    }}
                  >
                    {transferDest}
                  </Text>
                </View>
              </View>

              {/* Items Dispatched */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Package size={13} color="#94A3B8" />
                  <Text
                    style={{
                      fontSize: 11.5,
                      color: "#64748B",
                      fontWeight: "500",
                      marginLeft: 6,
                    }}
                  >
                    Items Dispatched
                  </Text>
                </View>

                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: isDark ? "#FFFFFF" : "#0F172A",
                  }}
                >
                  {dispatchedCount} {dispatchedCount === 1 ? "Item" : "Items"}
                </Text>
              </View>
            </>
          ) : isReturn ? (
            /* Return Challan Layout */
            <>
              {/* Vendor / Site */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <FileText size={13} color="#94A3B8" />
                  <Text
                    style={{
                      fontSize: 11.5,
                      color: "#64748B",
                      fontWeight: "500",
                      marginLeft: 6,
                    }}
                  >
                    Vendor / Site
                  </Text>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      color: isDark ? "#FFFFFF" : "#0F172A",
                    }}
                    numberOfLines={1}
                  >
                    {vendorName}
                  </Text>

                  {vendorCode ? (
                    <View
                      style={{
                        backgroundColor: isDark
                          ? "rgba(5, 150, 105, 0.15)"
                          : "#DCFCE7",
                        borderRadius: 5,
                        paddingHorizontal: 6,
                        paddingVertical: 1.5,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 9.5,
                          fontWeight: "700",
                          color: isDark ? "#6EE7B7" : "#15803D",
                        }}
                      >
                        {vendorCode}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {/* Dual Counter Box (Dispatched / Returned) */}
              <View
                style={{
                  backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                  borderWidth: 1,
                  borderColor: isDark ? "#333333" : "#E2E8F0",
                  borderRadius: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Text style={{ fontSize: 11, color: "#64748B" }}>
                  Dispatched:{" "}
                  <Text
                    style={{
                      fontWeight: "700",
                      color: isDark ? "#FFFFFF" : "#0F172A",
                      fontSize: 12,
                    }}
                  >
                    {dispatchedCount}
                  </Text>
                </Text>

                <Text style={{ fontSize: 11, color: "#059669" }}>
                  Returned:{" "}
                  <Text
                    style={{
                      fontWeight: "700",
                      color: "#059669",
                      fontSize: 12,
                    }}
                  >
                    {returnedCount}
                  </Text>
                </Text>
              </View>
            </>
          ) : (
            /* Delivery & Scrap Challan Layout */
            <>
              {/* Vendor / Site */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <FileText size={13} color="#94A3B8" />
                  <Text
                    style={{
                      fontSize: 11.5,
                      color: "#64748B",
                      fontWeight: "500",
                      marginLeft: 6,
                    }}
                  >
                    Vendor / Site
                  </Text>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      color: isDark ? "#FFFFFF" : "#0F172A",
                    }}
                    numberOfLines={1}
                  >
                    {vendorName}
                  </Text>

                  {vendorCode ? (
                    <View
                      style={{
                        backgroundColor: isDark
                          ? "rgba(37, 99, 235, 0.15)"
                          : "#F1F5F9",
                        borderWidth: 1,
                        borderColor: isDark
                          ? "rgba(37, 99, 235, 0.3)"
                          : "#E2E8F0",
                        borderRadius: 5,
                        paddingHorizontal: 5,
                        paddingVertical: 1,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 9.5,
                          fontWeight: "700",
                          color: isDark ? "#93C5FD" : "#475569",
                        }}
                      >
                        {vendorCode}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {/* Items Dispatched */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Package size={13} color="#94A3B8" />
                  <Text
                    style={{
                      fontSize: 11.5,
                      color: "#64748B",
                      fontWeight: "500",
                      marginLeft: 6,
                    }}
                  >
                    Items Dispatched
                  </Text>
                </View>

                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: isDark ? "#FFFFFF" : "#0F172A",
                  }}
                >
                  {dispatchedCount} {dispatchedCount === 1 ? "Item" : "Items"}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* Footer: Line Items & View Details CTA */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 10,
          }}
        >
          <Text
            style={{
              fontSize: 11,
              color: "#94A3B8",
              fontWeight: "500",
            }}
          >
            {lineItemsCount} {lineItemsCount === 1 ? "line item" : "line items"}
          </Text>

          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text
              style={{
                fontSize: 11.5,
                fontWeight: "700",
                color: "#2563EB",
                marginRight: 2,
              }}
            >
              View Challan Details
            </Text>
            <ChevronRight size={13} color="#2563EB" />
          </View>
        </View>
      </TouchableOpacity>
    </Card>
  );
};

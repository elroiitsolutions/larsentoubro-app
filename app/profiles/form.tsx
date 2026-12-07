import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  RefreshControl,
  Platform,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Building2,
  SlidersHorizontal,
  CheckCircle2,
  FileText,
  UploadCloud,
  ChevronRight,
} from "lucide-react-native";
import { ScreenWrapper } from "@/components/layout/ScreenWrapper";
import { useAppTheme } from "@/context/ThemeContext";
import { useAuthStore } from "@/features/auth/store/authStore";
import { Button } from "@/components/ui/Button";
import {
  DocumentAttachmentSection,
  QueuedDocument,
  buildDocumentFormData,
} from "@/components/common/DocumentAttachmentSection";
import { profileService } from "@/features/profiles/services/profileService";
import { ProfileDocument, ProfileType } from "@/features/profiles/types";
import { formService, FormDefinition, FormFieldDefinition } from "@/services/formService";
import { DynamicFormRenderer } from "@/components/common/DynamicFormRenderer";
import { validateEmail, validateIndianMobile } from "@/utils/validation";

const DOCUMENT_CATEGORIES = [
  "Aadhaar Card",
  "PAN Card",
  "GST Certificate",
  "Business Agreement",
  "Trade License",
  "Scrap License",
  "Other",
];

const getProfileTypeLabel = (type: ProfileType): string => {
  switch (type) {
    case "Subcontractor":
      return "Subcontractor";
    case "ScrapDealer":
      return "Scrap Dealer";
    case "Supplier":
      return "Supplier";
    default:
      return "Profile";
  }
};

const getSlugForType = (type: ProfileType): string => {
  switch (type) {
    case "Subcontractor":
      return "subcontractor-form";
    case "ScrapDealer":
      return "scrap-dealer-form";
    case "Supplier":
      return "supplier-form";
    default:
      return "subcontractor-form";
  }
};

const formatAadhaarNumber = (val: string, prevVal: string = ""): string => {
  if (prevVal.endsWith("-") && val === prevVal.slice(0, -1)) {
    val = val.slice(0, -1);
  }
  const digits = val.replace(/\D/g, "").slice(0, 12);
  const isDeleting = val.length < prevVal.length;

  if (digits.length <= 4) {
    if (digits.length === 4 && !isDeleting) {
      return `${digits}-`;
    }
    return digits;
  } else if (digits.length <= 8) {
    if (digits.length === 8 && !isDeleting) {
      return `${digits.slice(0, 4)}-${digits.slice(4)}-`;
    }
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  } else {
    return `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
};

const FALLBACK_SCHEMAS: Record<ProfileType, FormDefinition> = {
  Subcontractor: {
    slug: "subcontractor-form",
    name: "Subcontractor (Vendor) Form",
    fields: [
      { id: "name", name: "name", label: "Subcontractor / Vendor Name", type: "text", placeholder: "e.g. RADHE SWAMI CONSTRUCTION", required: true, validations: [{ type: "required", message: "Subcontractor / Vendor Name is required" }], order: 0 },
      { id: "code", name: "code", label: "Profile Code", type: "text", placeholder: "e.g. SUB-0001", order: 1 },
      { id: "contactPerson", name: "contactPerson", label: "Contact Person Name", type: "text", placeholder: "e.g. Dinesh G", order: 2 },
      { id: "contactDesignation", name: "contactDesignation", label: "Designation", type: "text", placeholder: "e.g. Site Manager / Proprietor", order: 3 },
      { id: "contactPhone", name: "contactPhone", label: "Primary Phone Number", type: "phone", placeholder: "e.g. 9934110587", required: true, validations: [{ type: "required", message: "Primary phone is required" }], order: 4 },
      { id: "alternatePhone", name: "alternatePhone", label: "Alternate Phone Number", type: "phone", placeholder: "e.g. 9876543210", order: 5 },
      { id: "contactEmail", name: "contactEmail", label: "Email Address", type: "email", placeholder: "e.g. contact@company.com", order: 6 },
      { id: "gstNumber", name: "gstNumber", label: "GST Number", type: "text", placeholder: "e.g. 27AAACL0140P1Z0", order: 7 },
      { id: "panNumber", name: "panNumber", label: "PAN Number", type: "text", placeholder: "e.g. AAACL0140P", order: 8 },
      { id: "aadhaarNumber", name: "aadhaarNumber", label: "Aadhaar Number", type: "text", placeholder: "e.g. 1234-5678-9012", order: 9 },
      { id: "licenseNumber", name: "licenseNumber", label: "Trade / Operating License No.", type: "text", placeholder: "e.g. LIC-2026-9812", order: 10 },
      { id: "address", name: "address", label: "Office / Site / Yard Address", type: "textarea", placeholder: "Enter registered business or site address", order: 11 },
    ],
  },
  ScrapDealer: {
    slug: "scrap-dealer-form",
    name: "Scrap Dealer Form",
    fields: [
      { id: "name", name: "name", label: "Scrap Dealer / Firm Name", type: "text", placeholder: "e.g. SHREE METALS SCRAP DEALERS", required: true, validations: [{ type: "required", message: "Firm name is required" }], order: 0 },
      { id: "code", name: "code", label: "Profile Code", type: "text", placeholder: "e.g. SCR-0001", order: 1 },
      { id: "contactPerson", name: "contactPerson", label: "Contact Person Name", type: "text", placeholder: "e.g. Ramesh Patel", order: 2 },
      { id: "contactDesignation", name: "contactDesignation", label: "Designation", type: "text", placeholder: "e.g. Proprietor / Manager", order: 3 },
      { id: "contactPhone", name: "contactPhone", label: "Primary Phone Number", type: "phone", placeholder: "e.g. 9820012345", required: true, validations: [{ type: "required", message: "Primary phone is required" }], order: 4 },
      { id: "alternatePhone", name: "alternatePhone", label: "Alternate Phone Number", type: "phone", placeholder: "e.g. 9876543210", order: 5 },
      { id: "contactEmail", name: "contactEmail", label: "Email Address", type: "email", placeholder: "e.g. ramesh@shreemetals.com", order: 6 },
      { id: "gstNumber", name: "gstNumber", label: "GST Number", type: "text", placeholder: "e.g. 27AAACS1234P1Z5", order: 7 },
      { id: "panNumber", name: "panNumber", label: "PAN Number", type: "text", placeholder: "e.g. AAACS1234P", order: 8 },
      { id: "aadhaarNumber", name: "aadhaarNumber", label: "Aadhaar Number", type: "text", placeholder: "e.g. 1234-5678-9012", order: 9 },
      { id: "licenseNumber", name: "licenseNumber", label: "Scrap Trade License No.", type: "text", placeholder: "e.g. PCB/SCRAP/2026/0892", order: 10 },
      { id: "address", name: "address", label: "Office / Site / Yard Address", type: "textarea", placeholder: "Enter scrap yard address", order: 11 },
    ],
  },
  Supplier: {
    slug: "supplier-form",
    name: "Supplier (Purchaser Name) Form",
    fields: [
      { id: "name", name: "name", label: "Supplier / Purchaser Name", type: "text", placeholder: "e.g. HILTI INDIA PRIVATE LIMITED", required: true, validations: [{ type: "required", message: "Supplier Name is required" }], order: 0 },
      { id: "code", name: "code", label: "Profile Code", type: "text", placeholder: "e.g. SUP-0001", order: 1 },
      { id: "contactPerson", name: "contactPerson", label: "Contact Person Name", type: "text", placeholder: "e.g. Amit Sharma", order: 2 },
      { id: "contactDesignation", name: "contactDesignation", label: "Designation", type: "text", placeholder: "e.g. Sales / Account Manager", order: 3 },
      { id: "contactPhone", name: "contactPhone", label: "Primary Phone Number", type: "phone", placeholder: "e.g. 9812345678", required: true, validations: [{ type: "required", message: "Primary phone is required" }], order: 4 },
      { id: "alternatePhone", name: "alternatePhone", label: "Alternate Phone Number", type: "phone", placeholder: "e.g. 9876543210", order: 5 },
      { id: "contactEmail", name: "contactEmail", label: "Email Address", type: "email", placeholder: "e.g. sales@hilti.com", order: 6 },
      { id: "gstNumber", name: "gstNumber", label: "GST Number", type: "text", placeholder: "e.g. 07AAACH0042P1Z3", order: 7 },
      { id: "panNumber", name: "panNumber", label: "PAN Number", type: "text", placeholder: "e.g. AAACH0042P", order: 8 },
      { id: "aadhaarNumber", name: "aadhaarNumber", label: "Aadhaar Number", type: "text", placeholder: "e.g. 1234-5678-9012", order: 9 },
      { id: "licenseNumber", name: "licenseNumber", label: "Trade / Operating License No.", type: "text", placeholder: "e.g. IND-MFG-9842", order: 10 },
      { id: "address", name: "address", label: "Office / Site / Yard Address", type: "textarea", placeholder: "Enter corporate address", order: 11 },
    ],
  },
};

export default function ProfileFormScreen() {
  const { id, defaultType } = useLocalSearchParams<{
    id?: string;
    defaultType?: ProfileType;
  }>();
  const router = useRouter();
  const { theme, isDark } = useAppTheme();
  const { user } = useAuthStore();

  const isEditing = !!id;
  const [loading, setLoading] = useState(isEditing);
  const [loadingSchema, setLoadingSchema] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [profileType, setProfileType] = useState<ProfileType>(
    defaultType || "Subcontractor"
  );

  const [formDef, setFormDef] = useState<FormDefinition | null>(null);
  const [fields, setFields] = useState<FormFieldDefinition[]>([]);
  const [values, setValues] = useState<Record<string, any>>({ status: "Active" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Tab & Document Uploads State (matches Web ProfileFormModal)
  const [activeTab, setActiveTab] = useState<"details" | "documents">("details");
  const [documents, setDocuments] = useState<ProfileDocument[]>([]);
  const [queuedDocuments, setQueuedDocuments] = useState<QueuedDocument[]>([]);
  const [docCategory, setDocCategory] = useState<string>("Aadhaar Card");
  const [docTitle, setDocTitle] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState<boolean>(false);

  // 1. Fetch Dynamic Form Schema configured in Form Management
  const loadSchema = useCallback(async (typeToLoad: ProfileType) => {
    const slug = getSlugForType(typeToLoad);
    setLoadingSchema(true);
    try {
      const schema = await formService.getFormBySlug(slug);
      if (schema && Array.isArray(schema.fields) && schema.fields.length > 0) {
        setFormDef(schema);
        const sorted = [...schema.fields]
          .filter((f) => !(f as any).disabled)
          .sort((a, b) => (a.order || 0) - (b.order || 0));
        setFields(sorted);
      } else {
        const fallback = FALLBACK_SCHEMAS[typeToLoad];
        setFormDef(fallback);
        setFields(fallback.fields);
      }
    } catch (e) {
      const fallback = FALLBACK_SCHEMAS[typeToLoad];
      setFormDef(fallback);
      setFields(fallback.fields);
    } finally {
      setLoadingSchema(false);
    }
  }, []);

  // 2. Load existing profile if editing
  const loadExistingProfile = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      const p = await profileService.getProfileById(id);
      if (p) {
        setProfileType(p.profileType);
        await loadSchema(p.profileType);

        const initialVals: Record<string, any> = {
          name: p.name || "",
          code: p.code || "",
          contactPerson: p.contactPerson || "",
          contactDesignation: p.contactDesignation || "",
          contactPhone: p.contactPhone || "",
          alternatePhone: p.alternatePhone || "",
          contactEmail: p.contactEmail || "",
          address: p.address || "",
          gstNumber: p.gstNumber || "",
          panNumber: p.panNumber || "",
          aadhaarNumber: p.aadhaarNumber || "",
          licenseNumber: p.licenseNumber || "",
          status: p.status || "Active",
          ...(p.customFields || {}),
        };

        if (Array.isArray(p.keyPersonnel) && p.keyPersonnel.length > 0) {
          const k0 = p.keyPersonnel[0];
          if (!initialVals.contactPerson && k0.name) initialVals.contactPerson = k0.name;
          if (!initialVals.contactDesignation && k0.designation) initialVals.contactDesignation = k0.designation;
          if (!initialVals.contactPhone && k0.phone) initialVals.contactPhone = k0.phone;
          if (!initialVals.alternatePhone && k0.alternatePhone) initialVals.alternatePhone = k0.alternatePhone;
          if (!initialVals.contactEmail && k0.email) initialVals.contactEmail = k0.email;
        }

        setValues(initialVals);
        setDocuments(Array.isArray(p.documents) ? p.documents : []);
      }
    } catch (err: any) {
      Alert.alert("Error", err?.message || "Failed to load profile details.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, loadSchema]);

  useEffect(() => {
    if (id) {
      loadExistingProfile();
    } else {
      loadSchema(profileType);
    }
  }, [id, loadExistingProfile, loadSchema, profileType]);

  const onRefresh = async () => {
    setRefreshing(true);
    if (id) {
      await loadExistingProfile();
    } else {
      await loadSchema(profileType);
      setRefreshing(false);
    }
  };

  const handleChange = (fieldName: string, val: any) => {
    let formatted = val;
    if (fieldName === "code" || fieldName === "gstNumber" || fieldName === "panNumber") {
      formatted = typeof val === "string" ? val.toUpperCase() : val;
    } else if (fieldName.toLowerCase().includes("aadhaar")) {
      formatted = typeof val === "string" ? formatAadhaarNumber(val, values[fieldName] || "") : val;
    } else if (fieldName.toLowerCase().includes("phone")) {
      formatted = typeof val === "string" ? val.replace(/\D/g, "").slice(0, 10) : val;
    }

    setValues((prev) => ({ ...prev, [fieldName]: formatted }));

    if (errors[fieldName]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[fieldName];
        return copy;
      });
    }
  };

  const handleUploadOrQueueDocument = async () => {
    if (!selectedFile) {
      Alert.alert("No File Selected", "Please select a document file first.");
      return;
    }

    if (!isEditing || !id) {
      const newQueued: QueuedDocument = {
        localId: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file: selectedFile,
        title: docTitle.trim() || selectedFile.name || docCategory,
        documentType: docCategory,
      };
      setQueuedDocuments((prev) => [...prev, newQueued]);
      setSelectedFile(null);
      setDocTitle("");
      return;
    }

    setUploadingDoc(true);
    try {
      const formData = buildDocumentFormData(selectedFile, docTitle, docCategory);
      const res = await profileService.uploadDocument(id, formData, profileType);
      if (res?.success && res?.data) {
        setDocuments(Array.isArray(res.data.documents) ? res.data.documents : []);
        setSelectedFile(null);
        setDocTitle("");
        Alert.alert("Success", "Document uploaded successfully.");
      } else {
        Alert.alert("Upload Failed", res?.message || "Failed to upload document.");
      }
    } catch (err: any) {
      Alert.alert(
        "Upload Failed",
        err?.response?.data?.message || err?.message || "Error uploading document."
      );
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleRemoveQueuedDoc = (localId: string) => {
    setQueuedDocuments((prev) => prev.filter((d) => d.localId !== localId));
  };

  const handleDeleteUploadedDoc = (docId?: string) => {
    if (!docId || !id) return;
    Alert.alert("Delete Document", "Remove this uploaded document from the profile?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            const res = await profileService.deleteDocument(id, docId);
            if (res?.success && res?.data) {
              setDocuments(Array.isArray(res.data.documents) ? res.data.documents : []);
            } else {
              Alert.alert("Delete Failed", res?.message || "Could not remove document.");
            }
          } catch (err: any) {
            Alert.alert(
              "Delete Failed",
              err?.response?.data?.message || err?.message || "Error deleting document."
            );
          }
        },
      },
    ]);
  };

  const handleSubmit = async () => {
    // 1. Validate required fields configured in the Form Definition
    const newErrors: Record<string, string> = {};
    fields.forEach((f) => {
      const isReq =
        Boolean(f.required) ||
        (Array.isArray(f.validations) &&
          f.validations.some((v: any) => v.type === "required"));

      const val = values[f.name];
      if (
        isReq &&
        (val === undefined || val === null || String(val).trim() === "")
      ) {
        const reqMessage =
          f.validations?.find((v: any) => v.type === "required")?.message ||
          `${f.label || f.name} is required`;
        newErrors[f.name] = reqMessage;
      }
    });

    // 2. Validate mobile number format: only 10 numbers, starts with 6-9, no country code
    fields.forEach((f) => {
      const fieldNameLower = f.name.toLowerCase();
      if (fieldNameLower.includes("phone") || f.type === "phone") {
        const phoneVal = values[f.name];
        if (phoneVal && String(phoneVal).trim()) {
          const phoneCheck = validateIndianMobile(String(phoneVal).trim(), f.label || f.name);
          if (!phoneCheck.isValid) {
            newErrors[f.name] = phoneCheck.error || "Must be a valid 10-digit Indian mobile number.";
          }
        }
      }
    });

    // 3. Validate email format for contactEmail or any field with type='email'
    fields.forEach((f) => {
      const fieldNameLower = f.name.toLowerCase();
      if (f.name === "contactEmail" || fieldNameLower.includes("email") || f.type === "email") {
        const emailVal = values[f.name];
        if (emailVal && String(emailVal).trim()) {
          const emailCheck = validateEmail(String(emailVal).trim());
          if (!emailCheck.isValid) {
            newErrors[f.name] = emailCheck.error || "Email must contain '@' and '.'.";
          }
        }
      }
    });

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setActiveTab("details");
      Alert.alert(
        "Required Fields Missing",
        "Please fill in all mandatory fields configured in Form Management before submitting."
      );
      return;
    }

    try {
      setSaving(true);

      const standardKeys = new Set([
        "name",
        "code",
        "contactPerson",
        "contactDesignation",
        "contactPhone",
        "alternatePhone",
        "contactEmail",
        "address",
        "gstNumber",
        "panNumber",
        "aadhaarNumber",
        "licenseNumber",
        "status",
        "profileType",
      ]);

      // Collect any custom fields added via Form Management into customFields
      const customFields: Record<string, any> = {};
      Object.keys(values).forEach((k) => {
        if (!standardKeys.has(k) && values[k] !== undefined) {
          customFields[k] = values[k];
        }
      });

      const primaryContactName = values.contactPerson || values.name || "";
      const primaryPhone = values.contactPhone || "";
      const primaryEmail = values.contactEmail || "";
      const keyPersonnel = [
        {
          name: primaryContactName,
          designation: values.contactDesignation || "",
          phone: primaryPhone,
          alternatePhone: values.alternatePhone || "",
          email: primaryEmail,
        },
      ];

      const payload = {
        profileType,
        name: String(values.name || "").trim(),
        code: String(values.code || "").trim().toUpperCase(),
        contactPerson: String(values.contactPerson || "").trim(),
        contactDesignation: String(values.contactDesignation || "").trim(),
        contactPhone: String(values.contactPhone || "").trim(),
        alternatePhone: String(values.alternatePhone || "").trim(),
        contactEmail: String(values.contactEmail || "").trim(),
        keyPersonnel,
        address: String(values.address || "").trim(),
        gstNumber: String(values.gstNumber || "").trim().toUpperCase(),
        panNumber: String(values.panNumber || "").trim().toUpperCase(),
        aadhaarNumber: String(values.aadhaarNumber || "").trim(),
        licenseNumber: String(values.licenseNumber || "").trim(),
        status: values.status || "Active",
        customFields,
        ...(!isEditing && user
          ? {
              createdBy: {
                _id: user.id || (user as any)._id || null,
                name: user.name || (user as any).username || "User",
                email: user.email || "",
                role: user.role || "User",
              },
            }
          : {}),
      };

      if (isEditing && id) {
        await profileService.updateProfile(id, payload);
        if (selectedFile) {
          const extraFormData = buildDocumentFormData(selectedFile, docTitle, docCategory);
          await profileService.uploadDocument(id, extraFormData, profileType).catch(() => {});
          setSelectedFile(null);
          setDocTitle("");
        }
        Alert.alert("Success", "Profile updated successfully.", [
          { text: "OK", onPress: () => router.back() },
        ]);
      } else {
        const createRes = await profileService.createProfile(payload);
        const createdId = createRes?.data?._id;
        const pendingUploads: QueuedDocument[] = [...queuedDocuments];
        if (selectedFile) {
          pendingUploads.push({
            localId: "pending_current",
            file: selectedFile,
            title: docTitle.trim() || selectedFile.name || docCategory,
            documentType: docCategory,
          });
        }

        let failedDocs = 0;
        if (createdId && pendingUploads.length > 0) {
          for (const item of pendingUploads) {
            try {
              const docFormData = buildDocumentFormData(item.file, item.title, item.documentType);
              await profileService.uploadDocument(createdId, docFormData, profileType);
            } catch {
              failedDocs += 1;
            }
          }
        }

        if (failedDocs > 0) {
          Alert.alert(
            "Profile Created",
            `Profile registered, but ${failedDocs} document(s) failed to upload. You can re-upload them from Edit Profile.`,
            [{ text: "OK", onPress: () => router.back() }]
          );
        } else {
          Alert.alert("Success", "Profile registered successfully.", [
            { text: "OK", onPress: () => router.back() },
          ]);
        }
      }
    } catch (err: any) {
      Alert.alert(
        isEditing ? "Update Failed" : "Registration Failed",
        err?.response?.data?.message || err?.message || "Could not save profile record."
      );
    } finally {
      setSaving(false);
    }
  };

  const activeSlug = getSlugForType(profileType);

  const totalDocCount = documents.length + queuedDocuments.length + (selectedFile ? 1 : 0);

  const profileTypeLabel = getProfileTypeLabel(profileType);

  return (
    <ScreenWrapper
      title={isEditing ? `Edit ${profileTypeLabel}` : `Register ${profileTypeLabel}`}
      subtitle={
        isEditing
          ? values.name || "Vendor / Contact Profile"
          : "Register Profile & Compliance Details"
      }
      showBack
      requiredPage="/profiles"
    >
      {loading ? (
        <View style={{ padding: 40, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={{ color: theme.textSecondary, fontSize: 13, marginTop: 12, fontWeight: "600" }}>
            Loading profile schema & details...
          </Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1, backgroundColor: isDark ? "#121212" : "#F8FAFC" }}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.primary]}
              tintColor={theme.primary}
            />
          }
        >
          {/* Profile Details / Documents Tab Bar (Matches Web) */}
          <View
            style={{
              flexDirection: "row",
              backgroundColor: isDark ? "#1E1E1E" : "#E2E8F0",
              borderRadius: 12,
              padding: 4,
              marginBottom: 14,
              gap: 4,
            }}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setActiveTab("details")}
              style={{
                flex: 1,
                paddingVertical: 9,
                borderRadius: 9,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor:
                  activeTab === "details"
                    ? theme.primary
                    : "transparent",
              }}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: activeTab === "details" ? "700" : "600",
                  color: activeTab === "details" ? "#FFFFFF" : theme.textSecondary,
                }}
              >
                Profile Details
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setActiveTab("documents")}
              style={{
                flex: 1,
                flexDirection: "row",
                paddingVertical: 9,
                borderRadius: 9,
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                backgroundColor:
                  activeTab === "documents"
                    ? theme.primary
                    : "transparent",
              }}
            >
              <FileText
                size={14}
                color={activeTab === "documents" ? "#FFFFFF" : theme.textSecondary}
              />
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: activeTab === "documents" ? "700" : "600",
                  color: activeTab === "documents" ? "#FFFFFF" : theme.textSecondary,
                }}
              >
                Documents ({totalDocCount})
              </Text>
            </TouchableOpacity>
          </View>

          {activeTab === "details" ? (
            <>
              {/* Form Management Schema Indicator Banner */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
                  borderRadius: 14,
                  marginBottom: 14,
                  borderWidth: 1,
                  borderColor: theme.border,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                  <SlidersHorizontal size={15} color={theme.primary} />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "700",
                        color: theme.text,
                      }}
                      numberOfLines={1}
                    >
                      {formDef?.name || `${profileType} Form Schema`}
                    </Text>
                    <Text
                      style={{
                        fontSize: 10,
                        color: theme.textSecondary,
                      }}
                      numberOfLines={1}
                    >
                      {fields.length} {fields.length === 1 ? "field" : "fields"} configured in Form Management
                    </Text>
                  </View>
                </View>

                <View
                  style={{
                    backgroundColor: isDark ? "#064E3B" : "#D1FAE5",
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 6,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <CheckCircle2 size={11} color="#059669" />
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: "700",
                      color: "#059669",
                      fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
                    }}
                  >
                    {activeSlug}
                  </Text>
                </View>
              </View>

              {/* Loading Schema Indicator */}
              {loadingSchema ? (
                <View style={{ padding: 30, alignItems: "center" }}>
                  <ActivityIndicator size="small" color={theme.primary} />
                  <Text style={{ marginTop: 8, fontSize: 12, color: theme.textSecondary }}>
                    Loading {profileType} fields...
                  </Text>
                </View>
              ) : (
                /* Dynamic Form Renderer - ONLY renders fields configured in Form Management */
                <DynamicFormRenderer
                  fields={fields}
                  values={values}
                  errors={errors}
                  onChange={handleChange}
                  cardStyle={true}
                />
              )}

              {/* Quick Jump to Documents Section */}
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setActiveTab("documents")}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                  borderWidth: 1,
                  borderColor: totalDocCount > 0 ? theme.primary : isDark ? "#2E2E33" : "#E2E8F0",
                  borderRadius: 14,
                  padding: 14,
                  marginTop: 4,
                  marginBottom: 8,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      backgroundColor: isDark ? "rgba(79, 70, 229, 0.18)" : "#EEF2FF",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <UploadCloud size={18} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: "700", color: theme.text }}>
                      Upload Compliance Documents ({totalDocCount})
                    </Text>
                    <Text style={{ fontSize: 11, color: theme.textSecondary, marginTop: 2 }}>
                      Attach Aadhaar, PAN, GST Certificate, Agreement or Trade License
                    </Text>
                  </View>
                </View>
                <ChevronRight size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            </>
          ) : (
            <DocumentAttachmentSection
              categories={DOCUMENT_CATEGORIES}
              docCategory={docCategory}
              onChangeCategory={setDocCategory}
              docTitle={docTitle}
              onChangeTitle={setDocTitle}
              selectedFile={selectedFile}
              onChangeSelectedFile={setSelectedFile}
              isEdit={isEditing}
              uploading={uploadingDoc}
              onUploadOrQueue={handleUploadOrQueueDocument}
              documents={documents}
              queuedDocuments={queuedDocuments}
              onRemoveQueued={handleRemoveQueuedDoc}
              onDeleteUploaded={handleDeleteUploadedDoc}
              getDownloadUrl={(doc) =>
                doc.fileName
                  ? profileService.getDocumentDownloadUrl(doc.fileName)
                  : doc.fileUrl
              }
              uploadTitle="Upload New Document (Aadhaar, PAN, GST, Agreement, License)"
              titlePlaceholder="e.g. GST Certificate 2026-27 or PAN Verification"
              emptySubtitle="Upload Aadhaar, PAN, GST certificate, agreements, or trade licenses above."
              pendingFooterNote="Attached documents will upload automatically when you tap Create Profile."
            />
          )}

          {/* Action Buttons */}
          <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
            <View style={{ flex: 1 }}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => router.back()}
                disabled={saving}
              />
            </View>
            <View style={{ flex: 1.4 }}>
              <Button
                title={isEditing ? "Update Profile" : "Create Profile"}
                onPress={handleSubmit}
                loading={saving}
                variant="primary"
                icon={<Building2 size={16} color="#FFFFFF" />}
              />
            </View>
          </View>
        </ScrollView>
      )}
    </ScreenWrapper>
  );
}

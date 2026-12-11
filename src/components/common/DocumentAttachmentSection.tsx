import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  Platform,
  Linking,
  ScrollView,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import {
  FileText,
  UploadCloud,
  Trash2,
  Eye,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
  Check,
} from "lucide-react-native";
import { useAppTheme } from "@/context/ThemeContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export interface UploadedDocumentItem {
  _id?: string;
  title: string;
  documentType?: string;
  fileName?: string;
  originalName: string;
  fileUrl?: string;
  fileSize?: number;
  uploadedAt?: string;
}

export interface QueuedDocument {
  localId: string;
  file: DocumentPicker.DocumentPickerAsset;
  title: string;
  documentType: string;
}

export function buildDocumentFormData(
  file: DocumentPicker.DocumentPickerAsset,
  title: string,
  documentType: string
): FormData {
  const formData = new FormData();
  if (Platform.OS === "web" && (file as any).file) {
    formData.append("file", (file as any).file);
  } else {
    formData.append("file", {
      uri: file.uri,
      name: file.name || `document_${Date.now()}`,
      type: file.mimeType || "application/octet-stream",
    } as any);
  }
  formData.append("title", title.trim() || file.name || "Compliance Document");
  formData.append("documentType", documentType || "Other");
  return formData;
}

interface DocumentAttachmentSectionProps {
  categories: string[];
  docCategory: string;
  onChangeCategory: (category: string) => void;
  docTitle: string;
  onChangeTitle: (title: string) => void;
  selectedFile: DocumentPicker.DocumentPickerAsset | null;
  onChangeSelectedFile: (file: DocumentPicker.DocumentPickerAsset | null) => void;
  isEdit: boolean;
  uploading: boolean;
  onUploadOrQueue: () => void;
  documents: UploadedDocumentItem[];
  queuedDocuments: QueuedDocument[];
  onRemoveQueued: (localId: string) => void;
  onDeleteUploaded: (docId?: string) => void;
  getDownloadUrl: (doc: UploadedDocumentItem) => string | undefined;
  uploadTitle?: string;
  titlePlaceholder?: string;
  emptySubtitle?: string;
  pendingFooterNote?: string;
}

export const DocumentAttachmentSection: React.FC<DocumentAttachmentSectionProps> = ({
  categories,
  docCategory,
  onChangeCategory,
  docTitle,
  onChangeTitle,
  selectedFile,
  onChangeSelectedFile,
  isEdit,
  uploading,
  onUploadOrQueue,
  documents,
  queuedDocuments,
  onRemoveQueued,
  onDeleteUploaded,
  getDownloadUrl,
  uploadTitle = "Upload New Document (Aadhaar, PAN, License, Contract)",
  titlePlaceholder = "e.g. Aadhaar Card copy or Verification Document",
  emptySubtitle = "Upload Aadhaar, PAN, license, or compliance documents above.",
  pendingFooterNote = "Attached documents will upload automatically when you submit.",
}) => {
  const { theme, isDark } = useAppTheme();
  const [categoryOpen, setCategoryOpen] = useState(false);

  const handlePickDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          "application/pdf",
          "image/*",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/vnd.ms-excel",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "text/csv",
          "application/zip",
        ],
        copyToCacheDirectory: true,
      });

      if (!res.canceled && res.assets && res.assets.length > 0) {
        const picked = res.assets[0];
        if (picked.size && picked.size > 25 * 1024 * 1024) {
          Alert.alert("File Too Large", "Maximum allowed document size is 25 MB.");
          return;
        }
        onChangeSelectedFile(picked);
      }
    } catch (err: any) {
      Alert.alert("Picker Error", err?.message || "Could not select document file.");
    }
  };

  const handleViewDocument = async (doc: UploadedDocumentItem) => {
    const fileUrl = getDownloadUrl(doc);
    if (!fileUrl) return;
    try {
      await Linking.openURL(fileUrl);
    } catch (err: any) {
      Alert.alert("Unable to Open", err?.message || "Could not open document link.");
    }
  };

  return (
    <View style={{ gap: 14 }}>
      {/* Upload Card */}
      <View
        style={{
          backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
          borderRadius: 16,
          borderWidth: 1,
          borderColor: isDark ? "#2E2E33" : "#E2E8F0",
          padding: 16,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingBottom: 10,
            marginBottom: 12,
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
          }}
        >
          <UploadCloud size={16} color={theme.primary} />
          <Text style={{ fontSize: 13, fontWeight: "700", color: theme.text, flex: 1 }}>
            {uploadTitle}
          </Text>
        </View>

        <Text
          style={{
            fontSize: 11,
            fontWeight: "700",
            textTransform: "uppercase",
            color: theme.textSecondary,
            marginBottom: 8,
          }}
        >
          Document Category *
        </Text>
        <View style={{ marginBottom: 14 }}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setCategoryOpen((prev) => !prev)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 13,
              paddingVertical: 11,
              borderRadius: 12,
              borderWidth: 1.5,
              borderColor: categoryOpen
                ? theme.primary
                : isDark
                ? "#334155"
                : "#E2E8F0",
              backgroundColor: isDark ? "#262626" : "#F8FAFC",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
              <FileText size={15} color={theme.primary} />
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: "600",
                  color: docCategory ? theme.text : theme.textSecondary,
                }}
                numberOfLines={1}
              >
                {docCategory || "Select Document Category"}
              </Text>
            </View>
            {categoryOpen ? (
              <ChevronUp size={17} color={theme.textSecondary} />
            ) : (
              <ChevronDown size={17} color={theme.textSecondary} />
            )}
          </TouchableOpacity>

          {categoryOpen && (
            <View
              style={{
                marginTop: 6,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: isDark ? "#334155" : "#CBD5E1",
                backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                maxHeight: 240,
                overflow: "hidden",
                ...Platform.select({
                  ios: {
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.14,
                    shadowRadius: 8,
                  },
                  android: {
                    elevation: 6,
                  },
                }),
              }}
            >
              <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                {categories.map((cat, index) => {
                  const active = docCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      activeOpacity={0.7}
                      onPress={() => {
                        onChangeCategory(cat);
                        setCategoryOpen(false);
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingHorizontal: 14,
                        paddingVertical: 11,
                        borderBottomWidth: index === categories.length - 1 ? 0 : 1,
                        borderBottomColor: isDark ? "#2E2E33" : "#F1F5F9",
                        backgroundColor: active
                          ? isDark
                            ? "rgba(79, 70, 229, 0.16)"
                            : "#EEF2FF"
                          : "transparent",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: active ? "700" : "500",
                          color: active ? theme.primary : theme.text,
                        }}
                      >
                        {cat}
                      </Text>
                      {active && <Check size={15} color={theme.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>

        <Input
          label="Document Title / Reference Name"
          value={docTitle}
          onChangeText={onChangeTitle}
          placeholder={titlePlaceholder}
          containerStyle={{ marginBottom: 12 }}
        />

        <Text
          style={{
            fontSize: 11,
            fontWeight: "700",
            textTransform: "uppercase",
            color: theme.textSecondary,
            marginBottom: 8,
          }}
        >
          Select Document File *
        </Text>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handlePickDocument}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            borderWidth: 1.5,
            borderStyle: "dashed",
            borderColor: selectedFile ? theme.primary : theme.border,
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: 12,
            backgroundColor: selectedFile
              ? isDark
                ? "rgba(79, 70, 229, 0.12)"
                : "#EEF2FF"
              : isDark
              ? "#121212"
              : "#F8FAFC",
            marginBottom: 12,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
            <FileText
              size={18}
              color={selectedFile ? theme.primary : theme.textSecondary}
            />
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: selectedFile ? "700" : "600",
                  color: selectedFile ? theme.text : theme.textSecondary,
                }}
                numberOfLines={1}
              >
                {selectedFile
                  ? selectedFile.name
                  : "Tap to choose PDF, Image, Word or Excel"}
              </Text>
              <Text style={{ fontSize: 10.5, color: theme.textSecondary, marginTop: 2 }}>
                {selectedFile && selectedFile.size
                  ? `${(selectedFile.size / 1024).toFixed(1)} KB`
                  : "Max file size: 25 MB"}
              </Text>
            </View>
          </View>
          {selectedFile ? (
            <TouchableOpacity
              onPress={() => onChangeSelectedFile(null)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ padding: 4 }}
            >
              <X size={16} color={theme.textSecondary} />
            </TouchableOpacity>
          ) : (
            <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.primary }}>
              Browse
            </Text>
          )}
        </TouchableOpacity>

        <Button
          title={
            isEdit
              ? uploading
                ? "Uploading..."
                : "Upload Document"
              : "Attach Document"
          }
          onPress={onUploadOrQueue}
          loading={uploading}
          disabled={!selectedFile || uploading}
          variant="primary"
          icon={<Plus size={15} color="#FFFFFF" />}
        />
        {!isEdit && (
          <Text
            style={{
              fontSize: 10.5,
              color: theme.textSecondary,
              marginTop: 8,
              textAlign: "center",
            }}
          >
            {pendingFooterNote}
          </Text>
        )}
      </View>

      {/* Associated Documents Card */}
      <View
        style={{
          backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
          borderRadius: 16,
          borderWidth: 1,
          borderColor: isDark ? "#2E2E33" : "#E2E8F0",
          padding: 16,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingBottom: 10,
            marginBottom: 12,
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
          }}
        >
          <FileText size={16} color={theme.primary} />
          <Text style={{ fontSize: 13, fontWeight: "700", color: theme.text }}>
            Associated Documents ({documents.length + queuedDocuments.length})
          </Text>
        </View>

        {documents.length === 0 && queuedDocuments.length === 0 ? (
          <View
            style={{
              paddingVertical: 24,
              alignItems: "center",
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: theme.border,
              borderRadius: 12,
            }}
          >
            <UploadCloud size={28} color={theme.textSecondary} style={{ opacity: 0.45 }} />
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: "600",
                color: theme.textSecondary,
                marginTop: 8,
              }}
            >
              No documents attached yet.
            </Text>
            <Text
              style={{
                fontSize: 11,
                color: theme.textSecondary,
                marginTop: 2,
                textAlign: "center",
                paddingHorizontal: 12,
              }}
            >
              {emptySubtitle}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {queuedDocuments.map((q) => (
              <View
                key={q.localId}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: 10,
                  borderRadius: 12,
                  backgroundColor: isDark ? "#262626" : "#F8FAFC",
                  borderWidth: 1,
                  borderColor: theme.border,
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.text }} numberOfLines={1}>
                      {q.title}
                    </Text>
                    <View
                      style={{
                        backgroundColor: isDark ? "#312E81" : "#E0E7FF",
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderRadius: 6,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: "700", color: theme.primary }}>
                        {q.documentType}
                      </Text>
                    </View>
                    <View
                      style={{
                        backgroundColor: isDark ? "#78350F" : "#FEF3C7",
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderRadius: 6,
                      }}
                    >
                      <Text style={{ fontSize: 9.5, fontWeight: "700", color: "#D97706" }}>
                        Ready to Upload
                      </Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 10.5, color: theme.textSecondary, marginTop: 3 }} numberOfLines={1}>
                    {q.file.name} {q.file.size ? `• ${(q.file.size / 1024).toFixed(1)} KB` : ""}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => onRemoveQueued(q.localId)}
                  style={{ padding: 6 }}
                >
                  <Trash2 size={16} color="#DC2626" />
                </TouchableOpacity>
              </View>
            ))}

            {documents.map((doc, idx) => (
              <View
                key={doc._id || `${doc.fileName || doc.originalName}_${idx}`}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: 10,
                  borderRadius: 12,
                  backgroundColor: isDark ? "#262626" : "#F8FAFC",
                  borderWidth: 1,
                  borderColor: theme.border,
                  gap: 8,
                }}
              >
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.text }} numberOfLines={1}>
                      {doc.title || doc.originalName}
                    </Text>
                    <View
                      style={{
                        backgroundColor: isDark ? "#1E293B" : "#E2E8F0",
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderRadius: 6,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: "700", color: theme.textSecondary }}>
                        {doc.documentType || "Document"}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 10.5, color: theme.textSecondary, marginTop: 3 }} numberOfLines={1}>
                    {doc.originalName} {doc.fileSize ? `• ${(doc.fileSize / 1024).toFixed(1)} KB` : ""}
                  </Text>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <TouchableOpacity
                    onPress={() => handleViewDocument(doc)}
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 6,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: theme.border,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Eye size={13} color={theme.primary} />
                    <Text style={{ fontSize: 11, fontWeight: "600", color: theme.text }}>
                      View
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => onDeleteUploaded(doc._id)}
                    style={{ padding: 6 }}
                  >
                    <Trash2 size={16} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
};

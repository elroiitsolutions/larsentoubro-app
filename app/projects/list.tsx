import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { Plus } from "lucide-react-native";
import { ScreenWrapper } from "@/components/layout/ScreenWrapper";
import { useAppTheme } from "@/context/ThemeContext";
import { useAuthStore } from "@/features/auth/store/authStore";
import { projectService } from "@/features/projects/services/projectService";
import { ProjectRecord } from "@/features/projects/types";
import { ProjectCard } from "@/features/projects/components/ProjectCard";
import { SearchBar } from "@/components/common/SearchBar";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { Loader } from "@/components/ui/Loader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";

export default function ProjectsListScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { theme } = useAppTheme();

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search State
  const [searchQuery, setSearchQuery] = useState("");

  // Delete Confirmation State
  const [deletingProject, setDeletingProject] = useState<ProjectRecord | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const canManageProjects =
    user?.role === "Admin" || user?.role === "Manager";

  const fetchProjects = useCallback(async () => {
    try {
      setError(null);
      const data = await projectService.getProjects();
      setProjects(data);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load projects. Please check your connection."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useFocusEffect(
    useCallback(() => {
      fetchProjects();
    }, [fetchProjects])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchProjects();
  };

  const handleDeleteConfirm = async () => {
    if (!deletingProject) return;
    setDeleteLoading(true);
    try {
      await projectService.deleteProject(deletingProject._id);
      Alert.alert("Success", "Project deleted successfully.");
      setDeletingProject(null);
      fetchProjects();
    } catch (err: any) {
      Alert.alert(
        "Delete Failed",
        err?.response?.data?.message || err?.message || "Could not delete project"
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => {
      return (
        p.name?.toLowerCase().includes(q) ||
        p.projectCode?.toLowerCase().includes(q) ||
        p.location?.toLowerCase().includes(q) ||
        p.lead?.toLowerCase().includes(q) ||
        p.department?.toLowerCase().includes(q)
      );
    });
  }, [projects, searchQuery]);

  return (
    <ScreenWrapper
      title="Projects Inventory"
      subtitle={`${filteredProjects.length} Projects Available`}
      showBackButton={true}
      showBack={true}
      onBack={() => router.push("/(tabs)/projects")}
      requiredPage="/projects"
    >
      {/* Search Bar & Add Project Button Row */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 10,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
      >
        <View style={{ flex: 1 }}>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search projects, code, site..."
          />
        </View>

        {canManageProjects && (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push("/projects/form" as any)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
              backgroundColor: theme.primary,
              paddingHorizontal: 12,
              height: 44,
              borderRadius: 12,
            }}
          >
            <Plus size={15} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12.5 }}>
              Add Project
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Projects List Content */}
      {loading ? (
        <Loader fullScreen message="Loading projects directory..." />
      ) : error ? (
        <ErrorState
          title="Failed to Load Projects"
          message={error}
          onRetry={() => {
            setLoading(true);
            fetchProjects();
          }}
        />
      ) : (
        <FlatList
          data={filteredProjects}
          keyExtractor={(item) => item._id}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 4,
            paddingBottom: 90,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.primary]}
              tintColor={theme.primary}
            />
          }
          renderItem={({ item }) => (
            <ProjectCard
              project={item}
              onPress={() => router.push(`/projects/${item._id}` as any)}
              canManage={canManageProjects}
              onEdit={() => {
                router.push({
                  pathname: "/projects/form",
                  params: { id: item._id },
                } as any);
              }}
              onDelete={() => setDeletingProject(item)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              title="No Projects Found"
              description={
                searchQuery
                  ? "No projects matched your search criteria."
                  : "No projects registered yet."
              }
              actionTitle={searchQuery ? "Clear Search" : undefined}
              onAction={() => {
                setSearchQuery("");
              }}
            />
          }
        />
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        visible={!!deletingProject}
        title="Delete Project"
        message={`Are you sure you want to delete "${deletingProject?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        destructive
        loading={deleteLoading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingProject(null)}
      />
    </ScreenWrapper>
  );
}

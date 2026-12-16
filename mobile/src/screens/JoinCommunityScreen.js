import useReduceMotion from '../hooks/useReduceMotion';
import TextInput from '../components/AppTextInput';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform, } from 'react-native';
import { Ionicons } from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import api from '../services/api';
import { CARD_SURFACE, COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';
import HapticPressable from '../components/HapticPressable';
import { haptics } from '../utils/haptics';
import useNavigationTask from '../hooks/useNavigationTask';

export default function JoinCommunityScreen({ navigation, route }) {
  const reduceMotion = useReduceMotion();
  const startNavigationTask = useNavigationTask(navigation);
  const { user, refreshUser } = useAuth();
  const { showError } = useError();
  const [neighborhoods, setNeighborhoods] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [joiningId, setJoiningId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(Boolean(route?.params?.create));
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [needsLocation, setNeedsLocation] = useState(false);

  // Returning from Edit Profile must use the newly saved location.
  useFocusEffect(useCallback(() => {
    let active = true;
    const fetchNeighborhoods = async () => {
      setIsLoading(true);
      try {
        if (!user?.city) {
          setNeedsLocation(true);
          setNeighborhoods([]);
        } else {
          setNeedsLocation(false);
          const data = await api.getCommunities();
          if (active) setNeighborhoods(data || []);
        }
      } catch (error) {
        console.error('Failed to fetch neighborhoods:', error);
      } finally {
        if (active) setIsLoading(false);
      }
    };
    fetchNeighborhoods();
    return () => { active = false; };
  }, [user?.city]));

  const handleJoin = async (neighborhood) => {
    const isCurrent = startNavigationTask();
    setJoiningId(neighborhood.id);
    try {
      await api.joinCommunity(neighborhood.id);
      await refreshUser();
      if (!isCurrent()) return;
      navigation.goBack();
    } catch (error) {
      if (!isCurrent()) return;
      if (error.code === 'REJOIN_APPROVAL_REQUIRED') {
        setNeighborhoods(items => items.map(item => item.id === neighborhood.id ? { ...item, isMember: false, rejoinStatus: 'pending' } : item));
        return;
      }
      showError({
        message: error.message || 'Couldn\'t join this neighborhood right now. Please check your connection and try again.',
        type: 'network',
      });
    } finally {
      setJoiningId(null);
    }
  };

  const handleCreate = async () => {
    const isCurrent = startNavigationTask();
    if (!newName.trim()) {
      showError({
        message: 'Give your neighborhood a name so others can find it.',
        type: 'validation',
      });
      return;
    }

    setIsCreating(true);
    try {
      // Creating a neighborhood already adds its organizer as a member.
      await api.createCommunity({
        name: newName.trim(),
        description: newDescription.trim() || undefined,
      });
      await refreshUser();
      setShowCreateModal(false);
      if (isCurrent()) navigation.goBack();
    } catch (error) {
      if (!isCurrent()) return;
      const errorCode = error.code || '';
      if (errorCode === 'LOCATION_REQUIRED') {
        setShowCreateModal(false);
        showError({
          message: 'We need your location to set up the neighborhood. Let\'s update your profile first.',
          type: 'validation',
        });
        navigation.navigate('EditProfile');
      } else {
        showError({
          message: error.message || 'Couldn\'t create the neighborhood right now. Please check your connection and try again.',
          type: 'network',
        });
      }
    } finally {
      setIsCreating(false);
    }
  };

  const query = searchQuery.trim().toLowerCase();
  const filteredNeighborhoods = neighborhoods.filter(c =>
    c.name?.toLowerCase().includes(query) ||
    c.description?.toLowerCase().includes(query)
  );

  const renderNeighborhood = ({ item }) => (
    <View style={[styles.cardBox, styles.neighborhoodCard]}>
      <View style={styles.neighborhoodCardContent}>
        <View style={styles.neighborhoodHeader}>
          {item.imageUrl ? (
            <Image source={{ uri: item.imageUrl }} style={styles.neighborhoodImage} />
          ) : (
            <View style={[styles.neighborhoodImage, styles.placeholderImage]}>
              <Ionicons name="home" size={24} color={COLORS.gray[500]} />
            </View>
          )}
          <View style={styles.neighborhoodInfo}>
            <Text style={styles.neighborhoodName}>{item.name}</Text>
            <Text style={styles.neighborhoodStats}>
              {item.memberCount || 0} {item.memberCount === 1 ? 'neighbor' : 'neighbors'}{item.distanceMiles ? ` • ${item.distanceMiles} mi away` : ''}
            </Text>
          </View>
        </View>

        {item.description && (
          <Text style={styles.neighborhoodDescription} numberOfLines={2}>
            {item.description}
          </Text>
        )}

        {item.isMember ? (
          <View style={styles.memberBadge}>
            <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} />
            <Text maxFontSizeMultiplier={1.4} style={styles.memberBadgeText}>Joined</Text>
          </View>
        ) : item.rejoinStatus === 'pending' ? (
          <View style={styles.memberBadge}>
            <Ionicons name="time-outline" size={18} color={COLORS.primary} />
            <View style={{ flex: 1 }}>
              <Text maxFontSizeMultiplier={1.4} style={styles.memberBadgeText}>Approval requested</Text>
              <Text style={styles.neighborhoodStats}>Waiting for a neighborhood steward.</Text>
            </View>
          </View>
        ) : (
          <HapticPressable scaleDown={0.97}
            style={styles.joinButton}
            onPress={() => handleJoin(item)}
            accessibilityLabel={item.rejoinStatus === 'removed' ? `Request to rejoin ${item.name}` : `Join ${item.name}`}
            disabled={joiningId !== null}
            haptic={null}
          >
            {joiningId === item.id ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Text style={styles.joinButtonText}>{item.rejoinStatus === 'removed' ? 'Request to rejoin' : 'Join Neighborhood'}</Text>
            )}
          </HapticPressable>
        )}
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.spinner} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Search */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={COLORS.textSecondary} />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search neighborhoods..."
          placeholderTextColor={COLORS.textSecondary}
        />
        {searchQuery.length > 0 && (
          <HapticPressable accessibilityLabel="Clear search" pressedBackgroundColor={COLORS.cardHover} onPress={() => setSearchQuery('')} haptic={null}>
            <Ionicons name="close-circle" size={20} color={COLORS.textSecondary} />
          </HapticPressable>
        )}
      </View>

      {/* Info */}
      <View style={styles.infoCard}>
        <Ionicons name="information-circle-outline" size={20} color={COLORS.primary} />
        <Text style={styles.infoText}>
          You can join more than one neighborhood in your town. You choose who sees each post.
        </Text>
      </View>

      {/* Create Button */}
      <HapticPressable scaleDown={0.97}
        style={styles.createButton}
        onPress={() => setShowCreateModal(true)}
        disabled={joiningId !== null}
        haptic={null}
      >
        <Ionicons name="add-circle-outline" size={22} color={COLORS.primary} />
        <Text style={styles.createButtonText}>Create New Neighborhood</Text>
      </HapticPressable>

      {/* Neighborhoods List */}
      <FlatList
        data={filteredNeighborhoods}
        keyboardShouldPersistTaps="handled"
        renderItem={renderNeighborhood}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name={needsLocation ? "location-outline" : "home-outline"} size={48} color={COLORS.gray[600]} />
            <Text style={styles.emptyText}>
              {needsLocation ? 'Location Required' : query ? 'No matching neighborhoods' : 'No neighborhoods nearby'}
            </Text>
            <Text style={styles.emptySubtext}>
              {needsLocation
                ? 'Set your town in your profile to find neighborhoods.'
                : query ? 'Try a shorter name or clear your search.' : 'Be the first to create a neighborhood in your area!'}
            </Text>
            {needsLocation && (
              <HapticPressable scaleDown={0.97}
                style={styles.setLocationButton}
                onPress={() => navigation.navigate('EditProfile')}
                haptic={null}
              >
                <Text style={styles.setLocationButtonText}>Set Location</Text>
              </HapticPressable>
            )}
          </View>
        }

      />

      {/* Create Modal */}
      <Modal
        visible={showCreateModal}
        animationType={reduceMotion ? 'none' : "slide"}
        transparent={true}
        onRequestClose={() => setShowCreateModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Neighborhood</Text>
              <HapticPressable pressedBackgroundColor={COLORS.cardHover} onPress={() => setShowCreateModal(false)} haptic={null}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </HapticPressable>
            </View>

            <Text maxFontSizeMultiplier={1.4} style={styles.inputLabel}>Neighborhood Name *</Text>
            <TextInput
              style={styles.input}
              value={newName}
              onChangeText={setNewName}
              placeholder="e.g., Maple Street, Downtown East"
              placeholderTextColor={COLORS.textSecondary}
              maxLength={100}
            />

            <Text maxFontSizeMultiplier={1.4} style={styles.inputLabel}>Description (optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={newDescription}
              onChangeText={setNewDescription}
              placeholder="Tell neighbors about your area..."
              placeholderTextColor={COLORS.textSecondary}
              multiline
              numberOfLines={3}
              maxLength={500}
            />

            <HapticPressable scaleDown={0.97}
              style={[styles.modalButton, isCreating && styles.modalButtonDisabled]}
              onPress={handleCreate}
              disabled={isCreating}
              haptic="light"
            >
              {isCreating ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.modalButtonText}>Create & Join</Text>
              )}
            </HapticPressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    margin: SPACING.lg,
    marginBottom: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.separator,
  },
  searchInput: {
    flex: 1,
    paddingVertical: SPACING.md + 2,
    paddingHorizontal: SPACING.md,
    ...TYPOGRAPHY.body,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.text,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.tints.primary15,
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.md,
    padding: SPACING.md + 2,
    borderRadius: RADIUS.md,
    gap: SPACING.md - 2,
  },
  infoText: {
    ...TYPOGRAPHY.footnote,
    flex: 1,
    color: COLORS.text,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.lg,
    padding: SPACING.md + 2,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
    gap: SPACING.sm,
  },
  createButtonText: {
    ...TYPOGRAPHY.button,
    color: COLORS.primary,
  },
  listContent: {
    padding: SPACING.lg,
    paddingTop: 0,
  },
  cardBox: { ...CARD_SURFACE, borderWidth: 1, borderColor: COLORS.border },
  neighborhoodCard: {
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  neighborhoodCardContent: {
    padding: SPACING.lg,
  },
  neighborhoodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  neighborhoodImage: {
    width: 50,
    height: 50,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.gray[700],
  },
  placeholderImage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  neighborhoodInfo: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  neighborhoodName: {
    ...TYPOGRAPHY.headline,
    color: COLORS.text,
  },
  neighborhoodStats: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  neighborhoodDescription: { ...TYPOGRAPHY.footnote,
    fontSize: TYPOGRAPHY.bodySmall.fontSize,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: SPACING.md,
  },
  joinButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md - 2,
    alignItems: 'center',
  },
  joinButtonText: { ...TYPOGRAPHY.button,
    color: COLORS.white,
  },
  memberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs + 2,
    paddingVertical: SPACING.md,
  },
  memberBadgeText: {
    ...TYPOGRAPHY.button,
    color: COLORS.primary,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    ...TYPOGRAPHY.headline,
    color: COLORS.text,
    marginTop: SPACING.lg,
  },
  emptySubtext: { ...TYPOGRAPHY.footnote,
    fontSize: TYPOGRAPHY.bodySmall.fontSize,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    textAlign: 'center',
    paddingHorizontal: SPACING.xl - 4,
  },
  setLocationButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.md - 2,
    marginTop: SPACING.xl - 4,
  },
  setLocationButtonText: { ...TYPOGRAPHY.button,
    color: COLORS.white,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: COLORS.photoCaptionSurface,
    justifyContent: 'flex-start',
    paddingTop: 60,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xxl,
    padding: SPACING.xl,
    marginHorizontal: SPACING.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  modalTitle: { ...TYPOGRAPHY.h2,
    fontSize: TYPOGRAPHY.title3.fontSize,
    color: COLORS.text,
  },
  inputLabel: { ...TYPOGRAPHY.buttonCaption,
    fontSize: TYPOGRAPHY.bodySmall.fontSize,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  input: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md + 2,
    ...TYPOGRAPHY.body,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.separator,
    marginBottom: SPACING.lg,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  modalButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.lg,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  modalButtonDisabled: {
    opacity: 0.7,
  },
  modalButtonText: { ...TYPOGRAPHY.button,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.white,
  },
  // Overlay styles
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.photoCaptionSurface,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 100,
    paddingHorizontal: SPACING.xl - 4,
  },
  overlayCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: 28,
    width: '100%',
    maxWidth: 340,
    borderWidth: 1,
    borderColor: COLORS.gray[700],
  },
  overlayIconContainer: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.tints.primary20,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: SPACING.lg,
  },
  overlayTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: SPACING.md - 2,
  },
  overlayText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.xl,
  },
  overlayButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md + 2,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  overlayButtonText: { ...TYPOGRAPHY.button,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.white,
  },
  overlayDismiss: {
    alignItems: 'center',
    paddingVertical: SPACING.md + 2,
    marginTop: SPACING.sm,
  },
  overlayDismissText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
  },
});

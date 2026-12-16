import useReduceMotion from '../hooks/useReduceMotion';
import ContentSafetyActions from '../components/ContentSafetyActions';
import { listingIcon } from '../utils/listingPresentation';
import { listingAvailability } from '../utils/listingAvailability';
import TownIdentityPrompt from '../components/TownIdentityPrompt';
import useNavigationTask from '../hooks/useNavigationTask';
import ActionButton from '../components/ActionButton';
import { refreshSavedListings, showSavedLocation } from '../hooks/useSavedListings';
import ListingOffer from '../components/ListingOffer';
import ListingPhotoViewer from '../components/ListingPhotoViewer';
import { useState, useEffect, useCallback, useRef } from 'react';
import { directFeeLabel, isSaleListing, isTransferListing } from '../utils/directFee';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Share,
  useWindowDimensions, } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence, } from 'react-native-reanimated';
import { Ionicons } from '../components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import VerifiedBadge from '../components/VerifiedBadge';
import HapticPressable from '../components/HapticPressable';
import ActionSheet from '../components/ActionSheet';
import RentalProgress from '../components/RentalProgress';
import { SkeletonCard } from '../components/SkeletonLoader';
import ShimmerImage from '../components/ShimmerImage';
import ItemPhotoPlaceholder from '../components/ItemPhotoPlaceholder';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import { showPostWarning } from '../components/PostingRules';
import { haptics } from '../utils/haptics';
import api from '../services/api';
import { COLORS, CONDITION_LABELS, SPACING, RADIUS, TYPOGRAPHY, ANIMATION } from '../utils/config';


export default function ListingDetailScreen({ route, navigation }) {
  const reduceMotion = useReduceMotion();
  const startNavigationTask = useNavigationTask(navigation, route.params.id);
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight, fontScale } = useWindowDimensions();
  const wide = windowWidth >= 768 && fontScale < 1.5;
  const pageWidth = Math.min(windowWidth, 1200);
  const galleryWidth = wide ? (pageWidth - 72) * 0.52 : windowWidth;
  const photoStyle = { width: galleryWidth, height: wide ? galleryWidth * 1.1 : 300 };
  const { id } = route.params;
  const { user } = useAuth();
  const { showToast, showError } = useError();
  const [listing, setListing] = useState(null);
  const [canRetry, setCanRetry] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPhoto, setCurrentPhoto] = useState(0);
  const [viewer, setViewer] = useState(null);
  const viewerVisible = viewer && listing?.photos?.[viewer.index] === viewer.uri;
  const gallery = useRef(null);
  const photoSource = useRef(null);
  const inlinePager = useRef(null);
  const selectedButton = useRef(null);
  const restorePage = useRef(false);
  const showPage = useCallback(index => {
    setCurrentPhoto(index);
    inlinePager.current?.scrollTo({ x: galleryWidth * index, animated: false });
  }, [galleryWidth]);
  const closePhoto = useCallback(() => {
    restorePage.current = true;
    setViewer(null);
  }, []);
  useEffect(() => {
    if (viewer || !restorePage.current) return;
    restorePage.current = false;
    // Modal focus restoration can scroll back to the original trigger. Focus
    // the newly selected photo after dismissal, then align its page exactly.
    selectedButton.current?.focus?.();
    showPage(currentPhoto);
  }, [viewer, currentPhoto, showPage]);
  // Measure on touch down. A quick tap or an accessibility action should never
  // wait for a layout callback before displaying the selected image.
  const measureGallery = () => {
    photoSource.current = null;
    if (reduceMotion) return;
    gallery.current?.measureInWindow?.((x, y, width, height) => {
      if (width > 0 && height > 0) photoSource.current = { x, y, width, height, windowWidth, windowHeight, radius: wide ? RADIUS.xl : 0 };
    });
  };
  const openPhoto = index => {
    showPage(index);
    setViewer({ index, uri: listing.photos[index], source: photoSource.current });
    photoSource.current = null;
  };
  const [save, setSave] = useState({ saved: false, busy: true });
  const saveRequest = useRef(0);
  const dismissUndo = useRef(null);
  const saving = useRef(false);
  const [deleteSheetVisible, setDeleteSheetVisible] = useState(false);
  const [messageLoading, setMessageLoading] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);
  const statusUpdate = useRef(null);
  const listingRead = useRef(0);

  const heartScale = useSharedValue(1);
  const heartAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
  }));

  const hasMounted = useRef(false);

  useEffect(() => {
    setIsLoading(true);
    setListing(null);
    setCurrentPhoto(0);
    setViewer(null);
    setChangingStatus(false);
    setDeleteSheetVisible(false);
    fetchListing();
    hasMounted.current = true;
    return () => {
      listingRead.current += 1;
      statusUpdate.current = null;
    };
  }, [id]);

  // Re-fetch listing when returning from edit screen
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      if (hasMounted.current) {
        fetchListing();
      }
    });
    return unsubscribe;
  }, [navigation, id]);

  const checkIfSaved = useCallback(async (previous = false) => {
    const request = ++saveRequest.current;
    setSave({ saved: previous, busy: true });
    try {
      const result = await api.checkSaved(id);
      if (saveRequest.current !== request) return;
      setSave({ saved: result.saved ?? result.isSaved, busy: false });
    } catch {
      if (saveRequest.current === request) setSave({ saved: previous, busy: false, retry: true });
    }
  }, [id]);

  useEffect(() => {
    saving.current = false;
    checkIfSaved();
    return () => { saveRequest.current += 1; };
  }, [checkIfSaved, user?.id]);

  const changeSaved = async (next, undo = false) => {
    if (saving.current) return;
    saving.current = true;
    dismissUndo.current?.();
    dismissUndo.current = null;
    const request = ++saveRequest.current;
    const isCurrent = startNavigationTask();
    setSave({ saved: next, busy: true });
    haptics.selection();
    heartScale.value = reduceMotion ? 1 : withSequence(
      withSpring(1.12, ANIMATION.spring.stiff),
      withSpring(1, ANIMATION.spring.stiff)
    );
    try {
      if (next) await api.saveListing(id);
      else await api.unsaveListing(id);
      if (saveRequest.current !== request) return;
      saving.current = false;
      setSave({ saved: next, busy: false });
      if (next && !undo) dismissUndo.current = showSavedLocation(user?.id, navigation, showToast, isCurrent);
      if (!next && isCurrent()) {
        dismissUndo.current = showToast('Removed from Saved', 'success', null, {
          label: 'Undo',
          onPress: () => {
            if (saveRequest.current === request && isCurrent()) changeSaved(true, true);
          },
        });
      }
    } catch {
      if (saveRequest.current !== request) return;
      saving.current = false;
      // A lost response can follow a successful write. Roll back immediately
      // and confirm with the server before accepting another tap.
      checkIfSaved(!next);
      if (isCurrent()) showError({ message: 'Couldn’t confirm the change to Saved. Please check and try again.' });
    } finally {
      // A fast swipe back may have refreshed the feed before this write finished.
      refreshSavedListings(user?.id);
    }
  };

  const handleShare = async () => {
    try {
      const isGiveaway = isTransferListing(listing);
      const priceText = directFeeLabel(listing) || (isGiveaway ? 'Free Item' : listing.isFree ? 'Free' : `$${listing.pricePerDay}/day`);
      const actionText = isSaleListing(listing) ? 'buy this item' : isGiveaway ? 'claim this free item' : 'borrow items from your neighbors';
      const message = `Check out "${listing.title}" on Borrowhood!\n\n${priceText}\n\nDownload Borrowhood to ${actionText}.`;

      await Share.share({
        message,
        title: listing.title,
      });
    } catch (error) {
      console.error('Failed to share:', error);
    }
  };

  const fetchListing = async () => {
    const read = ++listingRead.current;
    try {
      const data = await api.getListing(id);
      if (read !== listingRead.current) return;
      setListing(data);
      setCanRetry(false);
    } catch (error) {
      if (read !== listingRead.current) return;
      // Preserve a confirmed owner change through a transient follow-up failure.
      if (listing?.isOwner && listing.id === id && ![401, 403, 404, 410].includes(error?.status)) return;
      setViewer(null);
      setDeleteSheetVisible(false);
      setListing(null);
      setCanRetry(![403, 404, 410].includes(error?.status));
    } finally {
      if (read === listingRead.current) setIsLoading(false);
    }
  };

  const canChangeStatus = listing?.isOwner && listing.id === id && ['active', 'paused'].includes(listing.status);
  const paused = listing?.status === 'paused';
  const statusAction = paused ? 'Resume listing' : 'Pause listing';
  const toggleStatus = async () => {
    if (!canChangeStatus || statusUpdate.current) return;
    const isCurrent = startNavigationTask();
    statusUpdate.current = isCurrent;
    setChangingStatus(true);
    const status = paused ? 'active' : 'paused';
    try {
      await api.updateListing(id, { status });
      if (statusUpdate.current !== isCurrent) return;
      // PATCH confirms the change without returning the full listing. Keep the
      // confirmed status if refreshing the queue or exchange details fails.
      setListing(current => ({ ...current, status, availabilityStatus: paused ? undefined : 'paused' }));
      if (isCurrent()) showToast(paused ? 'Listing resumed' : 'Listing paused', 'success');
      await fetchListing();
    } catch (error) {
      if (!isCurrent()) return;
      if (paused && showPostWarning(error, showError, {
        action: 'resume',
        onEdit: () => { if (isCurrent()) navigation.navigate('EditListing', { listing }); },
      })) return;
      showError({ message: error.message || 'Couldn’t update your listing. Please try again.' });
    } finally {
      if (statusUpdate.current === isCurrent) {
        statusUpdate.current = null;
        setChangingStatus(false);
      }
    }
  };

  const handleDelete = async () => {
    const isCurrent = startNavigationTask();
    try {
      await api.deleteListing(id);
      showToast('Listing deleted', 'success');
      if (isCurrent()) navigation.goBack();
    } catch (error) {
      showError({ message: error.message || 'Couldn\'t delete this listing right now. Please check your connection and try again.' });
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.skeletonPadding}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      </View>
    );
  }

  if (!listing) {
    return (
      <View style={styles.errorContainer}>
        <Text accessibilityRole="alert" style={styles.errorText}>{canRetry
          ? 'Couldn’t load this listing.' : 'This listing is no longer available.'}</Text>
        {canRetry && <ActionButton label="Try again" onPress={() => { setIsLoading(true); fetchListing(); }} />}
      </View>
    );
  }

  const availability = listingAvailability(listing);
  const pending = listing.activeTransaction?.status === 'pending';
  const exchangeLabel = pending ? 'View request' : 'View exchange';
  const location = listing.distanceMiles
    ? `${listing.distanceMiles} mi away`
    : !listing.ownerMasked ? listing.owner?.city : null;
  const condition = CONDITION_LABELS[listing.condition];

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollContent} contentContainerStyle={[{ paddingBottom: SPACING.lg }, wide && { flexDirection: 'row', alignItems: 'flex-start', padding: 24, gap: 24, width: '100%', maxWidth: 1200, alignSelf: 'center' }]}>
        {/* Photo Gallery */}
        <View ref={gallery} collapsable={false} onTouchStart={measureGallery}
          style={[styles.gallery, wide && { width: galleryWidth, borderRadius: RADIUS.xl, overflow: 'hidden' }]}>
          <ScrollView
            ref={inlinePager}
            testID="ListingDetail.gallery"
            key={galleryWidth}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onLayout={() => showPage(Math.max(0, Math.min(listing.photos.length - 1, currentPhoto)))}
            onScroll={(e) => {
              const page = Math.round(e.nativeEvent.contentOffset.x / galleryWidth);
              if (!viewerVisible && page >= 0 && page < listing.photos.length && page !== currentPhoto) setCurrentPhoto(page);
            }}
            scrollEventThrottle={16}
          >
            {listing.photos.length > 0 ? (
              listing.photos.map((photo, index) => (
                <Pressable key={index} ref={currentPhoto === index ? selectedButton : null}
                  accessibilityRole="button" accessibilityLabel={`View full photo ${index + 1} of ${listing.photos.length}`}
                  accessibilityState={{ selected: currentPhoto === index }}
                  onPress={() => openPhoto(index)} style={photoStyle}>
                  <ShimmerImage
                    source={{ uri: photo }} placeholderIcon={listingIcon(listing)} category={listing.category} title={listing.title}
                    style={[styles.photo, photoStyle]}
                    sharedTransitionTag={!reduceMotion && index === 0 ? `listing-photo-${id}` : undefined}
                  />
                </Pressable>
              ))
            ) : (
              <ItemPhotoPlaceholder category={listing.category} title={listing.title} style={[styles.photo, photoStyle]} />
            )}
          </ScrollView>

          {listing.photos.length > 1 && (
            <View pointerEvents="none" style={styles.pagination}>
              {listing.photos.map((_, index) => (
                <Animated.View
                  key={index}
                  style={[
                    styles.dot,
                    currentPhoto === index && styles.dotActive,
                  ]}
                />
              ))}
            </View>
          )}

          {!listing.ownerMasked && (
            <View style={styles.photoActions}>
              {!listing.isOwner && <HapticPressable pressedBackgroundColor={COLORS.cardHover} testID="ListingDetail.button.save"
                accessibilityLabel={save.retry ? 'Retry saved status' : save.saved ? 'Unsave listing' : 'Save listing'}
                accessibilityState={{ selected: save.saved, busy: save.busy, disabled: save.busy }} disabled={save.busy}
                accessibilityRole="button" onPress={() => save.retry ? checkIfSaved(save.saved) : changeSaved(!save.saved)}
                haptic={null} style={styles.actionBtn}>
                <Animated.View style={heartAnimStyle}>
                  <Ionicons
                    name={save.retry ? 'refresh' : save.saved ? 'heart' : 'heart-outline'}
                    size={24}
                    color={save.saved && !save.retry ? COLORS.saved : COLORS.primary}
                    illustrated={false}
                  />
                </Animated.View>
              </HapticPressable>}
              {String(listing.visibility || '').split(',').includes('town') && !listing.sharingReviewRequired &&
                <HapticPressable pressedBackgroundColor={COLORS.cardHover} onPress={handleShare} accessibilityRole="button" accessibilityLabel="Share listing" haptic={null} style={styles.actionBtn}>
                <Ionicons name="arrow-redo-outline" size={20} color={COLORS.primary} />
              </HapticPressable>}
            </View>
          )}
        </View>

        {/* Content */}
        <View style={[styles.content, wide && { flex: 1, padding: 0, minWidth: 0 }]}>
          <View style={styles.itemSummary}>
            <Text testID="ListingDetail.title" accessibilityLabel="Listing title" accessibilityRole="header" style={styles.title}>{listing.title}</Text>
            {!listing.ownerMasked && <View style={styles.offerRow}><ListingOffer listing={listing} plain /></View>}
            {((!listing.ownerMasked && condition) || location) && (
              <View style={styles.itemMetadata}>
                {!listing.ownerMasked && condition && (
                  <View accessible accessibilityLabel={`Condition: ${condition}`}>
                    <Text maxFontSizeMultiplier={1.4} style={styles.conditionText}>{condition === 'Like New' ? 'Like new' : `${condition} condition`}</Text>
                  </View>
                )}
                {!!location && <View style={styles.locationRow}>
                  <Ionicons name="location-outline" size={14} color={COLORS.textSecondary} />
                  <Text style={styles.metadataText}>{location}</Text>
                </View>}
              </View>
            )}

            {!!listing.description && <View style={styles.descriptionSection}>
              <Text style={styles.description}>{listing.description}</Text>
            </View>}

            {(canChangeStatus || !availability.available) && <View style={[styles.availabilitySection, canChangeStatus && styles.statusRow]}>
              <View accessibilityLiveRegion="polite" style={canChangeStatus && styles.statusCopy}>
                <Text style={styles.sectionTitle}>{availability.available ? 'Active' : availability.label}</Text>
                {!availability.available && <Text style={styles.availabilityDetail}>
                  {canChangeStatus && paused ? 'New requests are on hold.' : availability.detail}
                </Text>}
              </View>
              {canChangeStatus && <HapticPressable
                accessibilityRole="button" accessibilityLabel={statusAction}
                accessibilityHint={paused ? 'Allows new requests when the item is available.' : 'Stops new requests and keeps current exchanges.'}
                accessibilityState={{ disabled: changingStatus, busy: changingStatus }}
                disabled={changingStatus} onPress={toggleStatus}
                style={styles.statusButton} pressedBackgroundColor={COLORS.cardHover}>
                <Text style={styles.statusLabel}>{changingStatus ? 'Updating…' : statusAction}</Text>
              </HapticPressable>}
            </View>}
          </View>

          {listing.ownerMasked ? (
            <TownIdentityPrompt onVerify={() => navigation.navigate('IdentityVerification', { source: 'town_browse' })} />
          ) : (
            <>
              {/* Active Transaction Status */}
              {listing.activeTransaction && (
                <View style={styles.transactionDepth}>
                  <RentalProgress
                    status={listing.activeTransaction.status}
                    paymentStatus={listing.activeTransaction.paymentStatus}
                    isBorrower={listing.activeTransaction.isBorrower}
                    isGiveaway={isTransferListing(listing)}
                    isSale={isSaleListing(listing)}
                  />
                </View>
              )}

              <View style={styles.detailsGroup}>
                <HapticPressable pressedBackgroundColor={COLORS.cardHover}
                  accessibilityRole="button"
                  accessibilityLabel="Comments"
                  onPress={() => navigation.navigate('ListingDiscussion', { listingId: listing.id, listing })}
                  style={styles.detailRow}
                >
                  <Ionicons name="chatbubbles" size={22} color={COLORS.textSecondary} />
                  <View style={styles.rowContent}>
                    <Text style={styles.rowTitle}>Comments</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
                </HapticPressable>

                <View style={styles.rowSeparator} />

                <HapticPressable pressedBackgroundColor={COLORS.cardHover}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${listing.owner.firstName} ${listing.owner.lastName}'s profile`}
                  onPress={() => navigation.navigate('UserProfile', { id: listing.owner.id })}
                  style={styles.detailRow}
                  haptic={null}
                >
                  {listing.owner.profilePhotoUrl ? (
                    <Image source={{ uri: listing.owner.profilePhotoUrl }} style={styles.ownerAvatar} />
                  ) : (
                    <View style={[styles.ownerAvatar, styles.avatarPlaceholder]}>
                      <Ionicons name="person" size={24} color={COLORS.primary} />
                    </View>
                  )}
                  <View style={styles.rowContent}>
                    <View style={styles.ownerNameRow}>
                      <Text style={[styles.rowTitle, styles.ownerName]}>
                        {listing.owner.firstName} {listing.owner.lastName}
                      </Text>
                      {listing.owner.isVerified === true && <VerifiedBadge size={18} />}
                    </View>
                    <Text style={styles.rowSubtitle}>Owner</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
                </HapticPressable>
              </View>
            </>
          )}
          {!listing.isOwner && <ContentSafetyActions type="listing" id={listing.id} variant="subtle" onBlocked={() => navigation.goBack()} />}
        </View>
      </ScrollView>

      {/* Footer Action Bar — hide for completed giveaways (nothing useful to show) */}
      {!listing.isOwner && !listing.ownerMasked && !(isTransferListing(listing) && !listing.isAvailable && !listing.activeTransaction) && (
        <View style={[styles.footerWrap, { paddingBottom: insets.bottom }]}>
          <View style={[styles.footerActions, wide && { width: '100%', maxWidth: 1200, alignSelf: 'center' }]}>
            <HapticPressable pressedBackgroundColor={COLORS.cardHover}
              style={[styles.messageButton, messageLoading && { opacity: 0.5 }]}
              testID="ListingDetail.button.message"
              accessibilityRole="button"
              accessibilityLabel="Message owner"
              accessibilityState={{ disabled: messageLoading, busy: messageLoading }}
              disabled={messageLoading}
              onPress={async () => {
                const isCurrent = startNavigationTask();
                setMessageLoading(true);
                try {
                  const conversations = await api.getConversations();
                  if (!isCurrent()) return;
                  const existing = conversations.find(c => c.otherUser?.id === listing.owner.id);
                  if (existing) {
                    navigation.navigate('Chat', { conversationId: existing.id, recipientId: listing.owner.id, listingId: listing.id, listing });
                  } else {
                    navigation.navigate('Chat', {
                    recipientId: listing.owner.id,
                    listingId: listing.id,
                    listing: {
                      id: listing.id,
                      title: listing.title,
                      photoUrl: listing.photos?.[0],
                      owner: listing.owner,
                    }
                  });
                  }
                } catch {
                  if (!isCurrent()) return;
                  navigation.navigate('Chat', {
                    recipientId: listing.owner.id,
                    listingId: listing.id,
                    listing: {
                      id: listing.id,
                      title: listing.title,
                      photoUrl: listing.photos?.[0],
                      owner: listing.owner,
                    }
                  });
                } finally {
                  setMessageLoading(false);
                }
              }}
              haptic={null}
            >
              <Ionicons name="chatbubble" size={20} color={COLORS.primary} />
              <Text maxFontSizeMultiplier={1.4} style={styles.messageButtonText}>
                {messageLoading ? 'Opening…' : !listing.isAvailable && !listing.activeTransaction ? "Message owner" : 'Message'}
              </Text>
            </HapticPressable>
            {availability.available && !listing.activeTransaction && (
              <HapticPressable scaleDown={0.97}
                testID="ListingDetail.button.borrow"
                accessibilityLabel={isSaleListing(listing) ? 'Request to buy this item' : isTransferListing(listing) ? 'Claim this item' : 'Request to Borrow'}
                accessibilityRole="button"
                style={styles.borrowButton}
                onPress={() => navigation.navigate('BorrowRequest', { listing, ...(route.params.projectItemId ? { projectItemId: route.params.projectItemId } : {}), ...(route.params.projectDraft ? { projectDraft: route.params.projectDraft } : {}) })}
                haptic={null}
              >
                <Text style={styles.borrowButtonText}>
                  {isSaleListing(listing) ? 'Request to Buy' : isTransferListing(listing) ? 'Request This Item' : 'Request to Borrow'}
                </Text>
              </HapticPressable>
            )}
            {listing.activeTransaction && (
              <HapticPressable scaleDown={0.97}
                testID="ListingDetail.button.exchange" accessibilityLabel={exchangeLabel}
                style={styles.borrowButton}
                onPress={() => navigation.navigate('TransactionDetail', { id: listing.activeTransaction.id })}
                haptic={null}
              >
                <Text style={styles.borrowButtonText}>{exchangeLabel}</Text>
              </HapticPressable>
            )}
          </View>
        </View>
      )}

      {listing.isOwner && (
        <View style={[styles.footerWrap, { paddingBottom: insets.bottom }]}>
          {(!!listing.pendingRequests || pending) && <HapticPressable pressedBackgroundColor={COLORS.cardHover}
            accessibilityLabel="View request queue" onPress={() => navigation.navigate('RequestQueue', { listingId: listing.id })}
            style={styles.queueButton}>
            <Text style={styles.queueLabel}>{listing.pendingRequests ? `${listing.pendingRequests} waiting · ` : ''}View queue</Text>
          </HapticPressable>}
          <View style={[styles.footerActions, wide && { width: '100%', maxWidth: 1200, alignSelf: 'center' }]}>
            <HapticPressable pressedBackgroundColor={COLORS.cardHover}
              style={styles.deleteButton}
              accessibilityRole="button"
              accessibilityLabel="Delete item"
              disabled={changingStatus}
              onPress={() => setDeleteSheetVisible(true)}
              haptic={null}
            >
              <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
            </HapticPressable>
            <HapticPressable scaleDown={0.97}
              accessibilityRole="button"
              accessibilityLabel="Edit item"
              disabled={changingStatus}
              style={[styles.borrowButton, styles.editButton, listing.activeTransaction && !pending && styles.editSecondary]}
              onPress={() => navigation.navigate('EditListing', { listing })}
              haptic={null}
            >
              <Text style={[styles.borrowButtonText, listing.activeTransaction && !pending && { color: COLORS.primary }]}>Edit</Text>
            </HapticPressable>
            {listing.activeTransaction && !pending && <HapticPressable scaleDown={0.97}
              accessibilityRole="button" accessibilityLabel="View active exchange" testID="ListingDetail.button.exchange"
              style={styles.borrowButton} onPress={() => navigation.navigate('TransactionDetail', { id: listing.activeTransaction.id })}>
              <Text style={styles.borrowButtonText}>View exchange</Text>
            </HapticPressable>}
          </View>
        </View>
      )}

      {viewerVisible && (
        <ListingPhotoViewer photos={listing.photos} initialIndex={viewer.index} source={viewer.source}
          onPageChange={showPage} onClose={closePhoto} reduceMotion={reduceMotion} />
      )}
      <ActionSheet
        isVisible={deleteSheetVisible}
        onClose={() => setDeleteSheetVisible(false)}
        title="Delete Listing"
        message={`Are you sure you want to delete "${listing?.title}"? This cannot be undone.`}
        actions={[
          {
            label: "Delete Listing",
            onPress: handleDelete,
            destructive: true,
          },
        ]}
        cancelLabel="Cancel"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surface },
  loadingContainer: { flex: 1, backgroundColor: COLORS.background },
  skeletonPadding: { padding: SPACING.lg, paddingTop: 100 },
  errorContainer: {
    flex: 1, padding: SPACING.lg, gap: SPACING.md,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  errorText: { ...TYPOGRAPHY.body, color: COLORS.textSecondary },
  gallery: { position: 'relative' },
  photo: { height: 300, backgroundColor: COLORS.separator },
  photoActions: {
    position: 'absolute',
    top: SPACING.lg,
    right: SPACING.lg,
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  actionBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pagination: {
    position: 'absolute',
    bottom: SPACING.lg,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.whiteOverlaySoft },
  dotActive: { backgroundColor: COLORS.white, width: 10, height: 10, borderRadius: 5 },
  content: { padding: 20 },
  itemSummary: { paddingBottom: SPACING.xl },
  title: { ...TYPOGRAPHY.h1, color: COLORS.text, lineHeight: 34 },
  offerRow: { marginTop: SPACING.sm },
  itemMetadata: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: SPACING.sm,
    rowGap: SPACING.xs,
    marginTop: SPACING.sm,
  },
  conditionText: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  metadataText: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, flexShrink: 1 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, flexShrink: 1 },
  descriptionSection: {
    marginTop: SPACING.lg,
    paddingTop: SPACING.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  description: { ...TYPOGRAPHY.body, color: COLORS.text, lineHeight: 24 },
  availabilitySection: {
    marginTop: SPACING.lg,
    paddingTop: SPACING.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  sectionTitle: { ...TYPOGRAPHY.headline, color: COLORS.text, marginBottom: SPACING.xs , },
  availabilityDetail: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary },
  statusRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: SPACING.md },
  statusCopy: { flexGrow: 1, flexBasis: 120 },
  statusButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    borderColor: COLORS.borderGreen, borderWidth: 1, borderRadius: RADIUS.md, maxWidth: '100%' },
  statusLabel: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary, textAlign: 'center' },
  transactionDepth: { marginBottom: SPACING.lg },
  queueButton: { minHeight: 48, padding: SPACING.md, marginBottom: SPACING.sm, borderWidth: 1, borderColor: COLORS.primary,
    borderRadius: RADIUS.md, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  queueLabel: { ...TYPOGRAPHY.button, color: COLORS.primary },
  detailsGroup: { marginBottom: SPACING.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.separator },
  detailRow: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    gap: SPACING.md,
  },
  rowContent: { flex: 1, minWidth: 0 },
  rowTitle: { ...TYPOGRAPHY.headline, color: COLORS.text },
  rowSubtitle: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, marginTop: 2 },
  rowSeparator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: SPACING.lg + 22 + SPACING.md,
    marginRight: SPACING.lg,
    backgroundColor: COLORS.separator,
  },
  ownerAvatar: {
    flexShrink: 0,
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
  },
  avatarPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  ownerNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ownerName: { flexShrink: 1 },
  footerWrap: {
    flexShrink: 0,
    backgroundColor: COLORS.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  scrollContent: { flex: 1 },
  footerActions: { flexDirection: 'row', alignItems: 'center', padding: SPACING.md, gap: SPACING.sm },
  messageButton: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 52,
    padding: SPACING.sm,
    gap: SPACING.xs,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.borderGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageButtonText: { ...TYPOGRAPHY.buttonCaption,
    color: COLORS.primary,
    textAlign: 'center',
    flexShrink: 1,
  },
  borrowButton: {
    flex: 2,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    gap: SPACING.sm,
  },
  deleteButton: {
    backgroundColor: COLORS.dangerMuted,
    width: 52,
    height: 52,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButton: { backgroundColor: COLORS.primary },
  editSecondary: { flex: 0, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.primary, paddingHorizontal: 16 },
  borrowButtonText: { color: COLORS.white, ...TYPOGRAPHY.headline, textAlign: 'center', flexShrink: 1 },
});

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
  Linking,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { format } from 'date-fns';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

const Colors = {
  primary: '#1a237e',
  accent: '#d4af37',
  success: '#2e7d32',
  warning: '#f57c00',
  background: '#f5f7fa',
  surface: '#ffffff',
  textPrimary: '#1a1a1a',
  textSecondary: '#5f6368',
  border: '#e0e0e0',
  white: '#ffffff',
};

interface Order {
  id: string;
  order_number: string;
  product_type: string;
  custom_category_name?: string;
  customer: {
    name: string;
    phone: string;
    email?: string;
    address?: string;
  };
  current_step: number;
  steps_completed: boolean[];
  total_steps: number;
  total_cost?: number;
  advance_payment?: number;
  balance?: number;
  final_payment?: number;
  deadline?: string;
  photos: string[];
  vendor_id?: string;
  notes?: string;
  status: string;
  is_delivered: boolean;
  delivery_date?: string;
  created_at: string;
}

interface Vendor {
  id: string;
  name: string;
  phone: string;
}

const PRODUCT_STEPS: { [key: string]: string[] } = {
  wedding_cards: [
    'Create design with details',
    'Send to party for proof reading',
    'Double check yourself',
    'Print batar paper and send for printing',
  ],
  visiting_cards: [
    'Create design',
    'Send for proof reading to party',
    'Double check yourself',
    'Mail files to printing vendor',
  ],
  bill_books: [
    'Create design',
    'Send for proof reading to party',
    'Double check yourself',
    'Mail files to printing vendor',
    'Send paper from vendor to printing vendor',
  ],
  other: [
    'Create design',
    'Send for proof reading',
    'Double check',
    'Send to vendor/printing',
  ],
};

export default function OrderDetail() {
  const { id } = useLocalSearchParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deliveryModalVisible, setDeliveryModalVisible] = useState(false);
  const [finalPaymentInput, setFinalPaymentInput] = useState('');
  const { token } = useAuth();
  const router = useRouter();

  useEffect(() => {
    loadOrderDetail();
  }, [id]);

  const loadOrderDetail = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/orders/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setOrder(data);
        
        if (data.vendor_id) {
          loadVendor(data.vendor_id);
        }
      } else {
        Alert.alert('Error', 'Failed to load order');
        router.back();
      }
    } catch (error) {
      console.error('Error loading order:', error);
      Alert.alert('Error', 'Failed to load order');
    } finally {
      setLoading(false);
    }
  };

  const loadVendor = async (vendorId: string) => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/vendors/${vendorId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setVendor(data);
      }
    } catch (error) {
      console.error('Error loading vendor:', error);
    }
  };

  const handleToggleStep = async (stepIndex: number) => {
    if (!order) return;

    try {
      const response = await fetch(
        `${EXPO_PUBLIC_BACKEND_URL}/api/orders/${id}/toggle-step?step_index=${stepIndex}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.ok) {
        loadOrderDetail();
      }
    } catch (error) {
      console.error('Error toggling step:', error);
      Alert.alert('Error', 'Failed to toggle step');
    }
  };

  const handleMarkDelivered = async () => {
    if (!order) return;

    const paymentAmount = parseFloat(finalPaymentInput) || 0;
    const remainingBalance = order.balance || 0;

    if (paymentAmount < 0) {
      Alert.alert('Error', 'Payment amount cannot be negative');
      return;
    }

    if (paymentAmount > remainingBalance) {
      Alert.alert('Error', `Payment cannot exceed balance (₹${remainingBalance})`);
      return;
    }

    try {
      const response = await fetch(
        `${EXPO_PUBLIC_BACKEND_URL}/api/orders/${id}/mark-delivered`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            final_payment: paymentAmount,
          }),
        }
      );

      if (response.ok) {
        Alert.alert('Success', 'Order marked as delivered!');
        setDeliveryModalVisible(false);
        setFinalPaymentInput('');
        loadOrderDetail();
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to mark as delivered');
    }
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photos');
      return;
    }

    const result = await ImagePicker.launchImagePickerAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      uploadPhoto(result.assets[0].base64);
    }
  };

  const uploadPhoto = async (base64: string) => {
    setUploadingPhoto(true);
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/orders/${id}/photos`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          order_id: id,
          photo_base64: `data:image/jpeg;base64,${base64}`,
        }),
      });

      if (response.ok) {
        Alert.alert('Success', 'Photo uploaded');
        loadOrderDetail();
      } else {
        Alert.alert('Error', 'Failed to upload photo');
      }
    } catch (error) {
      console.error('Error uploading photo:', error);
      Alert.alert('Error', 'Failed to upload photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCallCustomer = () => {
    if (order?.customer.phone) {
      Linking.openURL(`tel:${order.customer.phone}`);
    }
  };

  const handleCallVendor = () => {
    if (vendor?.phone) {
      Linking.openURL(`tel:${vendor.phone}`);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Order not found</Text>
      </View>
    );
  }

  const steps = PRODUCT_STEPS[order.product_type] || [];
  const completedCount = order.steps_completed.filter(Boolean).length;
  const progress = (completedCount / order.total_steps) * 100;

  const getProductTypeLabel = (type: string, customName?: string) => {
    if (type === 'other' && customName) return customName;
    const labels: { [key: string]: string } = {
      wedding_cards: 'Wedding Cards',
      visiting_cards: 'Visiting Cards',
      bill_books: 'Bill Books',
      other: 'Other',
    };
    return labels[type] || type;
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Order Details</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.orderHeader}>
          <Text style={styles.orderNumber}>{order.order_number}</Text>
          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: order.is_delivered 
                  ? Colors.success 
                  : order.status === 'completed' 
                  ? Colors.success 
                  : Colors.warning,
              },
            ]}
          >
            <Text style={styles.statusText}>
              {order.is_delivered ? 'Delivered' : order.status === 'completed' ? 'Completed' : 'In Progress'}
            </Text>
          </View>
        </View>

        <View style={styles.productTypeBadge}>
          <Text style={styles.productTypeText}>
            {getProductTypeLabel(order.product_type, order.custom_category_name)}
          </Text>
        </View>

        {order.deadline && (
          <View style={styles.deadlineCard}>
            <Ionicons name="calendar" size={20} color={Colors.warning} />
            <Text style={styles.deadlineText}>
              Deadline: {format(new Date(order.deadline), 'MMM dd, yyyy')}
            </Text>
          </View>
        )}

        {/* Progress Section */}
        <View style={styles.section}>
          <View style={styles.progressHeader}>
            <Text style={styles.sectionTitle}>Progress</Text>
            <Text style={styles.progressCount}>
              {completedCount}/{order.total_steps} steps
            </Text>
          </View>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
        </View>

        {/* Workflow Steps */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Workflow Steps</Text>
          {steps.map((step, index) => (
            <View key={index} style={styles.stepCard}>
              <View style={styles.stepHeader}>
                <TouchableOpacity
                  style={styles.stepCheckbox}
                  onPress={() => handleToggleStep(index)}
                >
                  {order.steps_completed[index] ? (
                    <Ionicons name="checkmark-circle" size={32} color={Colors.success} />
                  ) : (
                    <Ionicons name="ellipse-outline" size={32} color="#ccc" />
                  )}
                </TouchableOpacity>
                <Text
                  style={[
                    styles.stepText,
                    order.steps_completed[index] && styles.stepTextCompleted,
                  ]}
                >
                  {step}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Payment Details */}
        {(order.total_cost || order.advance_payment) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Payment Details</Text>
            <View style={styles.paymentCard}>
              <View style={styles.paymentRow}>
                <Text style={styles.paymentLabel}>Total Cost:</Text>
                <Text style={styles.paymentValue}>
                  ₹{order.total_cost?.toFixed(2) || '0.00'}
                </Text>
              </View>
              <View style={styles.paymentRow}>
                <Text style={styles.paymentLabel}>Advance Paid:</Text>
                <Text style={[styles.paymentValue, { color: Colors.success }]}>
                  ₹{order.advance_payment?.toFixed(2) || '0.00'}
                </Text>
              </View>
              {order.final_payment && order.final_payment > 0 && (
                <View style={styles.paymentRow}>
                  <Text style={styles.paymentLabel}>Final Payment:</Text>
                  <Text style={[styles.paymentValue, { color: Colors.success }]}>
                    ₹{order.final_payment.toFixed(2)}
                  </Text>
                </View>
              )}
              <View style={styles.divider} />
              <View style={styles.paymentRow}>
                <Text style={styles.paymentLabelBold}>Balance:</Text>
                <Text style={[styles.paymentValueBold, { 
                  color: (order.balance || 0) > 0 ? Colors.warning : Colors.success 
                }]}>
                  ₹{order.balance?.toFixed(2) || '0.00'}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Delivery Status */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Delivery Status</Text>
          {order.is_delivered ? (
            <View style={styles.deliveredCard}>
              <Ionicons name="checkmark-circle" size={48} color={Colors.success} />
              <Text style={styles.deliveredText}>Order Delivered!</Text>
              {order.delivery_date && (
                <Text style={styles.deliveryDate}>
                  on {format(new Date(order.delivery_date), 'MMM dd, yyyy')}
                </Text>
              )}
            </View>
          ) : (
            <TouchableOpacity
              style={styles.markDeliveredButton}
              onPress={() => setDeliveryModalVisible(true)}
            >
              <Ionicons name="cube" size={24} color={Colors.white} />
              <Text style={styles.markDeliveredText}>Mark as Delivered</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Customer Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Customer Information</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Ionicons name="person" size={20} color={Colors.primary} />
              <Text style={styles.infoText}>{order.customer.name}</Text>
            </View>
            <View style={styles.infoRow}>
              <Ionicons name="call" size={20} color={Colors.primary} />
              <Text style={styles.infoText}>{order.customer.phone}</Text>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleCallCustomer}
              >
                <Ionicons name="call" size={16} color={Colors.white} />
              </TouchableOpacity>
            </View>
            {order.customer.email && (
              <View style={styles.infoRow}>
                <Ionicons name="mail" size={20} color={Colors.primary} />
                <Text style={styles.infoText}>{order.customer.email}</Text>
              </View>
            )}
            {order.customer.address && (
              <View style={styles.infoRow}>
                <Ionicons name="location" size={20} color={Colors.primary} />
                <Text style={styles.infoText}>{order.customer.address}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Vendor Info */}
        {vendor && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Vendor</Text>
            <View style={styles.infoCard}>
              <View style={styles.infoRow}>
                <Ionicons name="business" size={20} color={Colors.primary} />
                <Text style={styles.infoText}>{vendor.name}</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="call" size={20} color={Colors.primary} />
                <Text style={styles.infoText}>{vendor.phone}</Text>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={handleCallVendor}
                >
                  <Ionicons name="call" size={16} color={Colors.white} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Photos */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Photos</Text>
          <View style={styles.photoActions}>
            <TouchableOpacity
              style={styles.photoButton}
              onPress={handlePickImage}
              disabled={uploadingPhoto}
            >
              <Ionicons name="image" size={24} color={Colors.primary} />
              <Text style={styles.photoButtonText}>Add Photo</Text>
            </TouchableOpacity>
          </View>

          {uploadingPhoto && (
            <View style={styles.uploadingContainer}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.uploadingText}>Uploading...</Text>
            </View>
          )}

          {order.photos.length > 0 ? (
            <View style={styles.photoGrid}>
              {order.photos.map((photo, index) => (
                <View key={index} style={styles.photoContainer}>
                  <Image source={{ uri: photo }} style={styles.photo} />
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.noPhotosText}>No photos added yet</Text>
          )}
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* Delivery Modal */}
      <Modal
        visible={deliveryModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setDeliveryModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.deliveryModal}>
            <Text style={styles.modalTitle}>Mark as Delivered</Text>
            
            <View style={styles.balanceInfo}>
              <Text style={styles.balanceInfoLabel}>Remaining Balance:</Text>
              <Text style={styles.balanceInfoAmount}>
                ₹{order?.balance?.toFixed(2) || '0.00'}
              </Text>
            </View>

            <Text style={styles.modalLabel}>Final Payment Received:</Text>
            <View style={styles.inputWithIcon}>
              <Text style={styles.currencySymbol}>₹</Text>
              <TextInput
                style={styles.inputWithPadding}
                value={finalPaymentInput}
                onChangeText={setFinalPaymentInput}
                placeholder="0"
                placeholderTextColor={Colors.textSecondary}
                keyboardType="numeric"
              />
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalButtonCancel}
                onPress={() => {
                  setDeliveryModalVisible(false);
                  setFinalPaymentInput('');
                }}
              >
                <Text style={styles.modalButtonTextCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalButtonConfirm}
                onPress={handleMarkDelivered}
              >
                <Text style={styles.modalButtonTextConfirm}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    paddingTop: 48,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.white,
  },
  content: {
    flex: 1,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: Colors.surface,
  },
  orderNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.textPrimary,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.white,
  },
  productTypeBadge: {
    backgroundColor: Colors.primary,
    marginHorizontal: 16,
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  productTypeText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
  },
  deadlineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff3e0',
    marginHorizontal: 16,
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  deadlineText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.warning,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  progressCount: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  progressBar: {
    height: 12,
    backgroundColor: '#E5E5E5',
    borderRadius: 6,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.success,
    borderRadius: 6,
  },
  stepCard: {
    backgroundColor: Colors.surface,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepCheckbox: {
    marginRight: 12,
  },
  stepText: {
    flex: 1,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  stepTextCompleted: {
    textDecorationLine: 'line-through',
    color: '#999',
  },
  paymentCard: {
    backgroundColor: Colors.surface,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  paymentLabel: {
    fontSize: 15,
    color: Colors.textSecondary,
  },
  paymentValue: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  paymentLabelBold: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  paymentValueBold: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 8,
  },
  deliveredCard: {
    backgroundColor: '#e8f5e9',
    padding: 32,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.success,
  },
  deliveredText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2e7d32',
    marginTop: 12,
  },
  deliveryDate: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  markDeliveredButton: {
    flexDirection: 'row',
    backgroundColor: Colors.success,
    padding: 16,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    shadowColor: Colors.success,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  markDeliveredText: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: '600',
  },
  infoCard: {
    backgroundColor: Colors.surface,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.success,
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoActions: {
    marginBottom: 16,
  },
  photoButton: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    padding: 12,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  photoButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  uploadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    gap: 8,
  },
  uploadingText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  photoContainer: {
    width: '48%',
    aspectRatio: 1,
  },
  photo: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  noPhotosText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    padding: 24,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  deliveryModal: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: Colors.textPrimary,
    marginBottom: 20,
    textAlign: 'center',
  },
  balanceInfo: {
    backgroundColor: '#fff3e0',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceInfoLabel: {
    fontSize: 16,
    color: '#e65100',
    fontWeight: '600',
  },
  balanceInfoAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#e65100',
  },
  modalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  inputWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  currencySymbol: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.textSecondary,
    paddingLeft: 16,
    paddingRight: 8,
  },
  inputWithPadding: {
    flex: 1,
    height: 48,
    fontSize: 16,
    color: Colors.textPrimary,
    paddingRight: 16,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  modalButtonCancel: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#ccc',
    alignItems: 'center',
  },
  modalButtonConfirm: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    backgroundColor: Colors.success,
    alignItems: 'center',
  },
  modalButtonTextCancel: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  modalButtonTextConfirm: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.white,
  },
});

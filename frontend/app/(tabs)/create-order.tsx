import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

// Elegant Colors
const Colors = {
  primary: '#1a237e',
  accent: '#d4af37',
  success: '#2e7d32',
  background: '#f5f7fa',
  surface: '#ffffff',
  textPrimary: '#1a1a1a',
  textSecondary: '#5f6368',
  border: '#e0e0e0',
  white: '#ffffff',
};

interface Vendor {
  id: string;
  name: string;
  phone: string;
}

export default function CreateOrder() {
  const [productType, setProductType] = useState('');
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [totalCost, setTotalCost] = useState('');
  const [advancePayment, setAdvancePayment] = useState('');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [selectedVendor, setSelectedVendor] = useState('');
  const [loading, setLoading] = useState(false);
  const { token } = useAuth();
  const router = useRouter();

  const productTypes = [
    { value: 'wedding_cards', label: 'Wedding Cards', icon: 'heart', color: '#e91e63' },
    { value: 'visiting_cards', label: 'Visiting Cards', icon: 'card', color: '#00bcd4' },
    { value: 'bill_books', label: 'Bill Books', icon: 'document-text', color: '#4caf50' },
    { value: 'other', label: 'Other', icon: 'add-circle', color: '#9c27b0' },
  ];

  useEffect(() => {
    loadVendors();
  }, []);

  const loadVendors = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/vendors`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setVendors(data);
      }
    } catch (error) {
      console.error('Error loading vendors:', error);
    }
  };

  const calculatedBalance = totalCost && advancePayment 
    ? (parseFloat(totalCost) - parseFloat(advancePayment)).toFixed(2)
    : totalCost ? parseFloat(totalCost).toFixed(2) : '0.00';

  const handleCreateOrder = async () => {
    if (!productType) {
      Alert.alert('Error', 'Please select a product type');
      return;
    }

    if (productType === 'other' && !customCategoryName.trim()) {
      Alert.alert('Error', 'Please enter a category name for "Other" type');
      return;
    }

    if (!customerName || !customerPhone) {
      Alert.alert('Error', 'Please fill in customer name and phone');
      return;
    }

    setLoading(true);
    try {
      const orderData = {
        product_type: productType,
        custom_category_name: productType === 'other' ? customCategoryName : null,
        customer: {
          name: customerName,
          phone: customerPhone,
          email: customerEmail || null,
          address: customerAddress || null,
        },
        total_cost: totalCost ? parseFloat(totalCost) : null,
        advance_payment: advancePayment ? parseFloat(advancePayment) : null,
        deadline: deadline ? new Date(deadline).toISOString() : null,
        notes: notes || null,
        vendor_id: selectedVendor || null,
      };

      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(orderData),
      });

      if (response.ok) {
        const data = await response.json();
        Alert.alert('Success', 'Order created successfully', [
          {
            text: 'OK',
            onPress: () => router.push(`/(tabs)/order-detail?id=${data.id}`),
          },
        ]);
      } else {
        const error = await response.json();
        Alert.alert('Error', error.detail || 'Failed to create order');
      }
    } catch (error) {
      console.error('Error creating order:', error);
      Alert.alert('Error', 'Failed to create order');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create New Order</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content}>
        <Text style={styles.sectionTitle}>Product Type *</Text>
        <View style={styles.productGrid}>
          {productTypes.map((type) => (
            <TouchableOpacity
              key={type.value}
              style={[
                styles.productCard,
                productType === type.value && styles.productCardSelected,
                { borderColor: type.color },
              ]}
              onPress={() => setProductType(type.value)}
            >
              <Ionicons
                name={type.icon as any}
                size={32}
                color={productType === type.value ? type.color : '#999'}
              />
              <Text
                style={[
                  styles.productLabel,
                  productType === type.value && { color: type.color },
                ]}
              >
                {type.label}
              </Text>
              {productType === type.value && (
                <Ionicons
                  name="checkmark-circle"
                  size={24}
                  color={type.color}
                  style={styles.checkmark}
                />
              )}
            </TouchableOpacity>
          ))}
        </View>

        {productType === 'other' && (
          <View style={styles.customNameContainer}>
            <Text style={styles.label}>Category Name *</Text>
            <TextInput
              style={styles.input}
              value={customCategoryName}
              onChangeText={setCustomCategoryName}
              placeholder="e.g., Banners, Stickers, Posters"
              placeholderTextColor={Colors.textSecondary}
            />
          </View>
        )}

        <Text style={styles.sectionTitle}>Customer Information</Text>

        <Text style={styles.label}>Name *</Text>
        <TextInput
          style={styles.input}
          value={customerName}
          onChangeText={setCustomerName}
          placeholder="Customer name"
          placeholderTextColor={Colors.textSecondary}
        />

        <Text style={styles.label}>Phone *</Text>
        <TextInput
          style={styles.input}
          value={customerPhone}
          onChangeText={setCustomerPhone}
          placeholder="Phone number"
          placeholderTextColor={Colors.textSecondary}
          keyboardType="phone-pad"
        />

        <Text style={styles.label}>Email (Optional)</Text>
        <TextInput
          style={styles.input}
          value={customerEmail}
          onChangeText={setCustomerEmail}
          placeholder="Email address"
          placeholderTextColor={Colors.textSecondary}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Address (Optional)</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={customerAddress}
          onChangeText={setCustomerAddress}
          placeholder="Customer address"
          placeholderTextColor={Colors.textSecondary}
          multiline
          numberOfLines={3}
        />

        <Text style={styles.sectionTitle}>Payment Details</Text>

        <Text style={styles.label}>Total Cost (Optional)</Text>
        <View style={styles.inputWithIcon}>
          <Text style={styles.currencySymbol}>₹</Text>
          <TextInput
            style={styles.inputWithPadding}
            value={totalCost}
            onChangeText={setTotalCost}
            placeholder="0"
            placeholderTextColor={Colors.textSecondary}
            keyboardType="numeric"
          />
        </View>

        <Text style={styles.label}>Advance Payment (Optional)</Text>
        <View style={styles.inputWithIcon}>
          <Text style={styles.currencySymbol}>₹</Text>
          <TextInput
            style={styles.inputWithPadding}
            value={advancePayment}
            onChangeText={setAdvancePayment}
            placeholder="0"
            placeholderTextColor={Colors.textSecondary}
            keyboardType="numeric"
          />
        </View>

        {(totalCost || advancePayment) && (
          <View style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>Balance Remaining:</Text>
            <Text style={styles.balanceAmount}>₹{calculatedBalance}</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Order Details</Text>

        <Text style={styles.label}>Deadline (Optional)</Text>
        <TextInput
          style={styles.input}
          value={deadline}
          onChangeText={setDeadline}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={Colors.textSecondary}
        />

        <Text style={styles.label}>Vendor (Optional)</Text>
        <View style={styles.vendorSelect}>
          <TouchableOpacity
            style={styles.vendorOption}
            onPress={() => setSelectedVendor('')}
          >
            <View
              style={[
                styles.radio,
                !selectedVendor && styles.radioSelected,
              ]}
            >
              {!selectedVendor && <View style={styles.radioDot} />}
            </View>
            <Text style={styles.vendorName}>No vendor</Text>
          </TouchableOpacity>

          {vendors.map((vendor) => (
            <TouchableOpacity
              key={vendor.id}
              style={styles.vendorOption}
              onPress={() => setSelectedVendor(vendor.id)}
            >
              <View
                style={[
                  styles.radio,
                  selectedVendor === vendor.id && styles.radioSelected,
                ]}
              >
                {selectedVendor === vendor.id && <View style={styles.radioDot} />}
              </View>
              <View>
                <Text style={styles.vendorName}>{vendor.name}</Text>
                <Text style={styles.vendorPhone}>{vendor.phone}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Notes (Optional)</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Additional notes"
          placeholderTextColor={Colors.textSecondary}
          multiline
          numberOfLines={4}
        />

        <TouchableOpacity
          style={[styles.createButton, loading && styles.createButtonDisabled]}
          onPress={handleCreateOrder}
          disabled={loading}
        >
          <Ionicons name="add-circle" size={24} color={Colors.primary} />
          <Text style={styles.createButtonText}>
            {loading ? 'Creating...' : 'Create Order'}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 32 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
    padding: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.textPrimary,
    marginTop: 16,
    marginBottom: 16,
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  productCard: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: Colors.surface,
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productCardSelected: {
    borderWidth: 3,
  },
  productLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 12,
    textAlign: 'center',
  },
  checkmark: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  customNameContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: Colors.textPrimary,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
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
  balanceCard: {
    backgroundColor: '#e8f5e9',
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    borderWidth: 2,
    borderColor: Colors.success,
  },
  balanceLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2e7d32',
  },
  balanceAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1b5e20',
  },
  vendorSelect: {
    backgroundColor: Colors.surface,
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  vendorOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioSelected: {
    borderColor: Colors.primary,
  },
  radioDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.primary,
  },
  vendorName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  vendorPhone: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  createButton: {
    flexDirection: 'row',
    backgroundColor: Colors.accent,
    padding: 16,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    gap: 12,
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  createButtonDisabled: {
    backgroundColor: '#999',
  },
  createButtonText: {
    color: Colors.primary,
    fontSize: 18,
    fontWeight: '700',
  },
});

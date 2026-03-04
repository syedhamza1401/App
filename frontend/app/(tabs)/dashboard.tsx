import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { format, differenceInDays } from 'date-fns';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

// Elegant Colors
const Colors = {
  primary: '#1a237e',
  accent: '#d4af37',
  success: '#2e7d32',
  info: '#1976d2',
  warning: '#f57c00',
  background: '#f5f7fa',
  surface: '#ffffff',
  textPrimary: '#1a1a1a',
  textSecondary: '#5f6368',
  white: '#ffffff',
};

interface DashboardStats {
  total_orders: number;
  active_orders: number;
  completed_orders: number;
  urgent_orders_count: number;
}

interface Order {
  id: string;
  order_number: string;
  product_type: string;
  customer: {
    name: string;
    phone: string;
  };
  current_step: number;
  total_steps: number;
  steps_completed: boolean[];
  deadline?: string;
  status: string;
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const { token, user } = useAuth();
  const router = useRouter();

  const loadDashboardData = async () => {
    try {
      const statsResponse = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/dashboard/stats`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (statsResponse.ok) {
        const statsData = await statsResponse.json();
        setStats(statsData);
      }

      const ordersResponse = await fetch(
        `${EXPO_PUBLIC_BACKEND_URL}/api/orders?status=in_progress`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (ordersResponse.ok) {
        const ordersData = await ordersResponse.json();
        setRecentOrders(ordersData.slice(0, 5));
      }
    } catch (error) {
      console.error('Error loading dashboard:', error);
      Alert.alert('Error', 'Failed to load dashboard data');
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  }, []);

  const getProductTypeLabel = (type: string) => {
    const labels: { [key: string]: string } = {
      wedding_cards: 'Wedding Cards',
      visiting_cards: 'Visiting Cards',
      bill_books: 'Bill Books',
      other: 'Other',
    };
    return labels[type] || type;
  };

  const getProductTypeColor = (type: string) => {
    const colors: { [key: string]: string } = {
      wedding_cards: '#e91e63',
      visiting_cards: '#00bcd4',
      bill_books: '#4caf50',
      other: '#9c27b0',
    };
    return colors[type] || Colors.primary;
  };

  const getUrgencyStatus = (deadline?: string) => {
    if (!deadline) return null;
    
    const daysUntil = differenceInDays(new Date(deadline), new Date());
    
    if (daysUntil < 0) return { text: 'Overdue', color: '#c62828' };
    if (daysUntil === 0) return { text: 'Due Today', color: Colors.warning };
    if (daysUntil === 1) return { text: 'Due Tomorrow', color: Colors.warning };
    if (daysUntil <= 2) return { text: `${daysUntil} days left`, color: Colors.warning };
    
    return null;
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.userName}>{user?.name}</Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/(tabs)/create-order')}>
          <View style={styles.addButton}>
            <Ionicons name="add" size={28} color={Colors.primary} />
          </View>
        </TouchableOpacity>
      </View>

      {stats && (
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: Colors.primary }]}>
            <Ionicons name="cube" size={36} color={Colors.white} />
            <Text style={styles.statNumber}>{stats.total_orders}</Text>
            <Text style={styles.statLabel}>Total Orders</Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: Colors.success }]}>
            <Ionicons name="refresh-circle" size={36} color={Colors.white} />
            <Text style={styles.statNumber}>{stats.active_orders}</Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: Colors.info }]}>
            <Ionicons name="checkmark-done-circle" size={36} color={Colors.white} />
            <Text style={styles.statNumber}>{stats.completed_orders}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: Colors.warning }]}>
            <Ionicons name="alert-circle" size={36} color={Colors.white} />
            <Text style={styles.statNumber}>{stats.urgent_orders_count}</Text>
            <Text style={styles.statLabel}>Urgent</Text>
          </View>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Active Orders</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/orders')}>
            <Text style={styles.seeAll}>See All →</Text>
          </TouchableOpacity>
        </View>

        {recentOrders.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="document-text-outline" size={64} color="#CCC" />
            <Text style={styles.emptyText}>No active orders</Text>
            <TouchableOpacity
              style={styles.createButton}
              onPress={() => router.push('/(tabs)/create-order')}
            >
              <Ionicons name="add-circle" size={20} color={Colors.white} />
              <Text style={styles.createButtonText}>Create New Order</Text>
            </TouchableOpacity>
          </View>
        ) : (
          recentOrders.map((order) => {
            const urgency = getUrgencyStatus(order.deadline);
            const completedSteps = order.steps_completed.filter(Boolean).length;
            const progress = (completedSteps / order.total_steps) * 100;

            return (
              <TouchableOpacity
                key={order.id}
                style={styles.orderCard}
                onPress={() => router.push(`/(tabs)/order-detail?id=${order.id}`)}
              >
                <View style={styles.orderHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.orderNumber}>{order.order_number}</Text>
                    <View
                      style={[
                        styles.productTypeBadge,
                        { backgroundColor: getProductTypeColor(order.product_type) },
                      ]}
                    >
                      <Text style={styles.productTypeText}>
                        {getProductTypeLabel(order.product_type)}
                      </Text>
                    </View>
                  </View>
                  {urgency && (
                    <View style={[styles.urgencyBadge, { backgroundColor: urgency.color }]}>
                      <Ionicons name="time" size={14} color={Colors.white} />
                      <Text style={styles.urgencyText}>{urgency.text}</Text>
                    </View>
                  )}
                </View>

                <Text style={styles.customerName}>{order.customer.name}</Text>
                <Text style={styles.customerPhone}>{order.customer.phone}</Text>

                <View style={styles.progressContainer}>
                  <View style={styles.progressBar}>
                    <View style={[styles.progressFill, { width: `${progress}%` }]} />
                  </View>
                  <Text style={styles.progressText}>
                    {completedSteps}/{order.total_steps} steps
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.primary,
    padding: 24,
    paddingTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  greeting: {
    fontSize: 16,
    color: Colors.white,
    opacity: 0.9,
  },
  userName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.white,
    marginTop: 4,
  },
  addButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
    marginTop: -30,
  },
  statCard: {
    flex: 1,
    minWidth: '47%',
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  statNumber: {
    fontSize: 36,
    fontWeight: 'bold',
    color: Colors.white,
    marginTop: 8,
  },
  statLabel: {
    fontSize: 14,
    color: Colors.white,
    marginTop: 4,
    opacity: 0.95,
    fontWeight: '600',
  },
  section: {
    padding: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: Colors.textPrimary,
  },
  seeAll: {
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '600',
  },
  orderCard: {
    backgroundColor: Colors.surface,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderLeftWidth: 4,
    borderLeftColor: Colors.accent,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderNumber: {
    fontSize: 17,
    fontWeight: 'bold',
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  productTypeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  productTypeText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.white,
  },
  urgencyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  urgencyText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.white,
  },
  customerName: {
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 4,
    fontWeight: '500',
  },
  customerPhone: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#E5E5E5',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.success,
    borderRadius: 4,
  },
  progressText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 18,
    color: '#999',
    marginTop: 16,
    marginBottom: 24,
  },
  createButton: {
    flexDirection: 'row',
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    gap: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  createButtonText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
});

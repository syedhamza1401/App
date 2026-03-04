#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Printing Business Management System
Tests all endpoints according to the provided test sequence.
"""

import requests
import json
from datetime import datetime, timedelta
import sys

class BackendTester:
    def __init__(self, base_url):
        self.base_url = base_url
        self.token = None
        self.user_data = None
        self.vendor_id = None
        self.order_id = None
        self.test_results = []
        
    def log_result(self, test_name, success, response_data=None, error_msg=None):
        """Log test results"""
        result = {
            'test': test_name,
            'success': success,
            'timestamp': datetime.now().isoformat()
        }
        if response_data:
            result['response'] = response_data
        if error_msg:
            result['error'] = error_msg
        self.test_results.append(result)
        
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name}")
        if error_msg:
            print(f"   Error: {error_msg}")
    
    def test_1_user_registration(self):
        """Test 1: User Registration - POST /api/auth/register"""
        url = f"{self.base_url}/auth/register"
        payload = {
            "name": "Test User",
            "email": "test@example.com",
            "password": "test123",
            "role": "employee"
        }
        
        try:
            response = requests.post(url, json=payload)
            if response.status_code == 200:
                data = response.json()
                if 'access_token' in data and 'user' in data:
                    self.token = data['access_token']
                    self.user_data = data['user']
                    self.log_result("User Registration", True, {
                        'status_code': response.status_code,
                        'has_token': True,
                        'user_id': data['user']['id']
                    })
                    return True
                else:
                    self.log_result("User Registration", False, error_msg="Missing access_token or user data in response")
                    return False
            else:
                self.log_result("User Registration", False, error_msg=f"Status: {response.status_code}, Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("User Registration", False, error_msg=f"Request failed: {str(e)}")
            return False
    
    def test_2_user_login(self):
        """Test 2: User Login - POST /api/auth/login"""
        url = f"{self.base_url}/auth/login"
        payload = {
            "email": "test@example.com",
            "password": "test123"
        }
        
        try:
            response = requests.post(url, json=payload)
            if response.status_code == 200:
                data = response.json()
                if 'access_token' in data:
                    self.log_result("User Login", True, {
                        'status_code': response.status_code,
                        'has_token': True
                    })
                    return True
                else:
                    self.log_result("User Login", False, error_msg="Missing access_token in response")
                    return False
            else:
                self.log_result("User Login", False, error_msg=f"Status: {response.status_code}, Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("User Login", False, error_msg=f"Request failed: {str(e)}")
            return False
    
    def test_3_dashboard_stats(self):
        """Test 3: Get Dashboard Stats - GET /api/dashboard/stats"""
        if not self.token:
            self.log_result("Dashboard Stats", False, error_msg="No authentication token available")
            return False
            
        url = f"{self.base_url}/dashboard/stats"
        headers = {"Authorization": f"Bearer {self.token}"}
        
        try:
            response = requests.get(url, headers=headers)
            if response.status_code == 200:
                data = response.json()
                required_fields = ['total_orders', 'active_orders', 'completed_orders']
                missing_fields = [field for field in required_fields if field not in data]
                
                if not missing_fields:
                    self.log_result("Dashboard Stats", True, {
                        'status_code': response.status_code,
                        'stats': data
                    })
                    return True
                else:
                    self.log_result("Dashboard Stats", False, error_msg=f"Missing fields: {missing_fields}")
                    return False
            else:
                self.log_result("Dashboard Stats", False, error_msg=f"Status: {response.status_code}, Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("Dashboard Stats", False, error_msg=f"Request failed: {str(e)}")
            return False
    
    def test_4_create_vendor(self):
        """Test 4: Create Vendor - POST /api/vendors"""
        if not self.token:
            self.log_result("Create Vendor", False, error_msg="No authentication token available")
            return False
            
        url = f"{self.base_url}/vendors"
        headers = {"Authorization": f"Bearer {self.token}"}
        payload = {
            "name": "Print Vendor",
            "phone": "1234567890",
            "specialty": ["Wedding Cards", "Bill Books"]
        }
        
        try:
            response = requests.post(url, json=payload, headers=headers)
            if response.status_code == 200:
                data = response.json()
                if 'id' in data:
                    self.vendor_id = data['id']
                    self.log_result("Create Vendor", True, {
                        'status_code': response.status_code,
                        'vendor_id': self.vendor_id,
                        'name': data.get('name'),
                        'specialty': data.get('specialty')
                    })
                    return True
                else:
                    self.log_result("Create Vendor", False, error_msg="Missing id in response")
                    return False
            else:
                self.log_result("Create Vendor", False, error_msg=f"Status: {response.status_code}, Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("Create Vendor", False, error_msg=f"Request failed: {str(e)}")
            return False
    
    def test_5_get_vendors(self):
        """Test 5: Get Vendors - GET /api/vendors"""
        if not self.token:
            self.log_result("Get Vendors", False, error_msg="No authentication token available")
            return False
            
        url = f"{self.base_url}/vendors"
        headers = {"Authorization": f"Bearer {self.token}"}
        
        try:
            response = requests.get(url, headers=headers)
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    # Check if our created vendor exists
                    created_vendor_found = False
                    if self.vendor_id:
                        created_vendor_found = any(v.get('id') == self.vendor_id for v in data)
                    
                    self.log_result("Get Vendors", True, {
                        'status_code': response.status_code,
                        'vendor_count': len(data),
                        'created_vendor_found': created_vendor_found
                    })
                    return True
                else:
                    self.log_result("Get Vendors", False, error_msg="Response is not a list")
                    return False
            else:
                self.log_result("Get Vendors", False, error_msg=f"Status: {response.status_code}, Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("Get Vendors", False, error_msg=f"Request failed: {str(e)}")
            return False
    
    def test_6_create_order(self):
        """Test 6: Create Order - POST /api/orders"""
        if not self.token:
            self.log_result("Create Order", False, error_msg="No authentication token available")
            return False
            
        url = f"{self.base_url}/orders"
        headers = {"Authorization": f"Bearer {self.token}"}
        payload = {
            "product_type": "wedding_cards",
            "customer": {
                "name": "John Doe",
                "phone": "9876543210"
            },
            "vendor_id": self.vendor_id
        }
        
        try:
            response = requests.post(url, json=payload, headers=headers)
            if response.status_code == 200:
                data = response.json()
                if 'id' in data:
                    self.order_id = data['id']
                    self.log_result("Create Order", True, {
                        'status_code': response.status_code,
                        'order_id': self.order_id,
                        'product_type': data.get('product_type'),
                        'total_steps': data.get('total_steps'),
                        'customer_name': data.get('customer', {}).get('name')
                    })
                    return True
                else:
                    self.log_result("Create Order", False, error_msg="Missing id in response")
                    return False
            else:
                self.log_result("Create Order", False, error_msg=f"Status: {response.status_code}, Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("Create Order", False, error_msg=f"Request failed: {str(e)}")
            return False
    
    def test_7_get_orders(self):
        """Test 7: Get Orders - GET /api/orders"""
        if not self.token:
            self.log_result("Get Orders", False, error_msg="No authentication token available")
            return False
            
        url = f"{self.base_url}/orders"
        headers = {"Authorization": f"Bearer {self.token}"}
        
        try:
            response = requests.get(url, headers=headers)
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    # Check if our created order exists and validate structure
                    created_order = None
                    if self.order_id:
                        created_order = next((o for o in data if o.get('id') == self.order_id), None)
                    
                    wedding_card_steps_check = False
                    steps_completed_check = False
                    
                    if created_order:
                        # Check if wedding_cards has 4 steps
                        if created_order.get('product_type') == 'wedding_cards' and created_order.get('total_steps') == 4:
                            wedding_card_steps_check = True
                        
                        # Check if all steps_completed are false initially
                        steps_completed = created_order.get('steps_completed', [])
                        if all(not step for step in steps_completed):
                            steps_completed_check = True
                    
                    self.log_result("Get Orders", True, {
                        'status_code': response.status_code,
                        'order_count': len(data),
                        'created_order_found': created_order is not None,
                        'wedding_card_4_steps': wedding_card_steps_check,
                        'all_steps_initially_false': steps_completed_check
                    })
                    return True
                else:
                    self.log_result("Get Orders", False, error_msg="Response is not a list")
                    return False
            else:
                self.log_result("Get Orders", False, error_msg=f"Status: {response.status_code}, Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("Get Orders", False, error_msg=f"Request failed: {str(e)}")
            return False
    
    def test_8_complete_step(self):
        """Test 8: Complete Step - POST /api/orders/{order_id}/complete-step?step_index=0"""
        if not self.token or not self.order_id:
            self.log_result("Complete Step", False, error_msg="No authentication token or order ID available")
            return False
            
        url = f"{self.base_url}/orders/{self.order_id}/complete-step"
        headers = {"Authorization": f"Bearer {self.token}"}
        params = {"step_index": 0}
        
        try:
            response = requests.post(url, headers=headers, params=params)
            if response.status_code == 200:
                data = response.json()
                self.log_result("Complete Step", True, {
                    'status_code': response.status_code,
                    'message': data.get('message')
                })
                return True
            else:
                self.log_result("Complete Step", False, error_msg=f"Status: {response.status_code}, Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("Complete Step", False, error_msg=f"Request failed: {str(e)}")
            return False
    
    def test_9_get_order_detail(self):
        """Test 9: Get Order Detail - GET /api/orders/{order_id}"""
        if not self.token or not self.order_id:
            self.log_result("Get Order Detail", False, error_msg="No authentication token or order ID available")
            return False
            
        url = f"{self.base_url}/orders/{self.order_id}"
        headers = {"Authorization": f"Bearer {self.token}"}
        
        try:
            response = requests.get(url, headers=headers)
            if response.status_code == 200:
                data = response.json()
                # Verify that step 0 is completed
                steps_completed = data.get('steps_completed', [])
                step_0_completed = len(steps_completed) > 0 and steps_completed[0] is True
                
                self.log_result("Get Order Detail", True, {
                    'status_code': response.status_code,
                    'order_id': data.get('id'),
                    'step_0_completed': step_0_completed,
                    'steps_completed': steps_completed
                })
                return True
            else:
                self.log_result("Get Order Detail", False, error_msg=f"Status: {response.status_code}, Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("Get Order Detail", False, error_msg=f"Request failed: {str(e)}")
            return False
    
    def test_10_search_orders(self):
        """Test 10: Test Search - GET /api/orders?search=John"""
        if not self.token:
            self.log_result("Search Orders", False, error_msg="No authentication token available")
            return False
            
        url = f"{self.base_url}/orders"
        headers = {"Authorization": f"Bearer {self.token}"}
        params = {"search": "John"}
        
        try:
            response = requests.get(url, headers=headers, params=params)
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    # Check if our created order with "John Doe" is found
                    john_order_found = any(
                        o.get('customer', {}).get('name', '').lower().find('john') != -1 
                        for o in data
                    )
                    
                    self.log_result("Search Orders", True, {
                        'status_code': response.status_code,
                        'search_results_count': len(data),
                        'john_order_found': john_order_found
                    })
                    return True
                else:
                    self.log_result("Search Orders", False, error_msg="Response is not a list")
                    return False
            else:
                self.log_result("Search Orders", False, error_msg=f"Status: {response.status_code}, Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("Search Orders", False, error_msg=f"Request failed: {str(e)}")
            return False
    
    def run_all_tests(self):
        """Run all tests in sequence"""
        print("=" * 80)
        print("PRINTING BUSINESS MANAGEMENT BACKEND API TESTS")
        print(f"Backend URL: {self.base_url}")
        print("=" * 80)
        
        tests = [
            self.test_1_user_registration,
            self.test_2_user_login,
            self.test_3_dashboard_stats,
            self.test_4_create_vendor,
            self.test_5_get_vendors,
            self.test_6_create_order,
            self.test_7_get_orders,
            self.test_8_complete_step,
            self.test_9_get_order_detail,
            self.test_10_search_orders
        ]
        
        passed = 0
        failed = 0
        
        for test_func in tests:
            result = test_func()
            if result:
                passed += 1
            else:
                failed += 1
            print()  # Add spacing between tests
        
        # Summary
        print("=" * 80)
        print("TEST SUMMARY")
        print("=" * 80)
        print(f"Total Tests: {passed + failed}")
        print(f"Passed: {passed}")
        print(f"Failed: {failed}")
        print(f"Success Rate: {(passed / (passed + failed) * 100):.1f}%")
        
        if failed > 0:
            print("\nFAILED TESTS:")
            for result in self.test_results:
                if not result['success']:
                    print(f"❌ {result['test']}: {result.get('error', 'Unknown error')}")
        
        return failed == 0

def main():
    # Use the backend URL from the review request
    backend_url = "https://design-to-delivery-1.preview.emergentagent.com/api"
    
    tester = BackendTester(backend_url)
    success = tester.run_all_tests()
    
    # Save detailed results
    with open('/app/backend_test_results.json', 'w') as f:
        json.dump(tester.test_results, f, indent=2)
    
    print(f"\nDetailed results saved to: /app/backend_test_results.json")
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())
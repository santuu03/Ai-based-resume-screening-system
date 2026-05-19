#!/usr/bin/env python3
"""
Verification Script for Candidate Name Enhancement
Tests the complete implementation of the feature
"""

import requests
import json
import sys

BASE_URL = "http://localhost:5001/api"
TIMEOUT = 10

def print_header(text):
    print(f"\n{'='*60}")
    print(f"  {text}")
    print('='*60)

def print_test(num, name):
    print(f"\n[TEST {num}] {name}")
    print("-" * 60)

def print_pass(msg):
    print(f"✅ PASS: {msg}")

def print_fail(msg):
    print(f"❌ FAIL: {msg}")
    return False

def test_health_check():
    """Test 1: Health check"""
    print_test(1, "Backend Health Check")
    try:
        resp = requests.get(f"{BASE_URL}/health", timeout=TIMEOUT)
        data = resp.json()
        if resp.status_code == 200 and data.get("success"):
            print_pass("Backend is running")
            print(f"   Version: {data['data']['version']}")
            return True
        else:
            return print_fail(f"Unexpected response: {resp.status_code}")
    except Exception as e:
        return print_fail(f"Connection failed: {e}")

def test_upload_without_name():
    """Test 2: Upload without candidate name (should fail)"""
    print_test(2, "Upload Without Candidate Name (Should Fail)")
    try:
        # Create a minimal test file
        test_content = b"John Doe\nSoftware Engineer\nSkills: Python, JavaScript"
        files = {'file': ('test.txt', test_content, 'text/plain')}
        # Don't send candidate_name
        
        resp = requests.post(
            f"{BASE_URL}/upload",
            files=files,
            timeout=TIMEOUT
        )
        
        # Should fail with our new validation
        if resp.status_code == 400 or "required" in resp.text.lower():
            print_pass("Backend rejects upload without candidate name")
            data = resp.json()
            print(f"   Error: {data.get('error', 'N/A')}")
            return True
        else:
            return print_fail(f"Expected 400, got {resp.status_code}")
    except Exception as e:
        return print_fail(f"Request failed: {e}")

def test_upload_with_empty_name():
    """Test 3: Upload with empty candidate name (should fail)"""
    print_test(3, "Upload With Empty Candidate Name (Should Fail)")
    try:
        test_content = b"Jane Smith\nData Scientist\nSkills: Python, SQL"
        files = {'file': ('test2.txt', test_content, 'text/plain')}
        data = {'candidate_name': '   '}  # Only spaces
        
        resp = requests.post(
            f"{BASE_URL}/upload",
            files=files,
            data=data,
            timeout=TIMEOUT
        )
        
        if resp.status_code == 400 or "required" in resp.text.lower():
            print_pass("Backend rejects empty candidate name")
            resp_data = resp.json()
            print(f"   Error: {resp_data.get('error', 'N/A')}")
            return True
        else:
            return print_fail(f"Expected 400, got {resp.status_code}")
    except Exception as e:
        return print_fail(f"Request failed: {e}")

def test_upload_with_valid_name():
    """Test 4: Upload with valid candidate name (should succeed)"""
    print_test(4, "Upload With Valid Candidate Name (Should Succeed)")
    try:
        test_content = b"Alice Johnson\nDevOps Engineer\nSkills: Docker, Kubernetes, AWS"
        files = {'file': ('test3.txt', test_content, 'text/plain')}
        data = {'candidate_name': 'Alice Johnson'}
        
        resp = requests.post(
            f"{BASE_URL}/upload",
            files=files,
            data=data,
            timeout=TIMEOUT
        )
        
        if resp.status_code == 201 and resp.json().get('success'):
            print_pass("Backend accepts valid candidate name")
            resp_data = resp.json()['data']
            print(f"   Resume ID: {resp_data['resume_id']}")
            print(f"   Candidate Name: {resp_data['candidate_name']}")
            return True
        else:
            return print_fail(f"Upload failed: {resp.status_code}")
    except Exception as e:
        return print_fail(f"Request failed: {e}")

def test_get_results():
    """Test 5: Verify candidate names in results"""
    print_test(5, "Verify Candidate Names in Results")
    try:
        resp = requests.get(f"{BASE_URL}/results", timeout=TIMEOUT)
        
        if resp.status_code == 200:
            data = resp.json()
            candidates = data.get('data', {}).get('candidates', [])
            
            if candidates:
                print_pass(f"Retrieved {len(candidates)} candidate(s)")
                for i, candidate in enumerate(candidates[:3], 1):
                    name = candidate.get('candidate_name', 'N/A')
                    score = candidate.get('score', 'N/A')
                    print(f"   {i}. {name} - Score: {score}")
                return True
            else:
                print_pass("No candidates yet (this is OK for fresh install)")
                return True
        else:
            return print_fail(f"Results retrieval failed: {resp.status_code}")
    except Exception as e:
        return print_fail(f"Request failed: {e}")

def test_validation_messages():
    """Test 6: Verify validation error messages"""
    print_test(6, "Verify Validation Error Messages")
    try:
        test_content = b"Test Resume\nSkills: Testing"
        files = {'file': ('test_msg.txt', test_content, 'text/plain')}
        
        resp = requests.post(
            f"{BASE_URL}/upload",
            files=files,
            data={'candidate_name': ''},
            timeout=TIMEOUT
        )
        
        error_msg = resp.json().get('error', '')
        if 'candidate name' in error_msg.lower() and 'required' in error_msg.lower():
            print_pass("Error message is clear and informative")
            print(f"   Message: '{error_msg}'")
            return True
        else:
            return print_fail(f"Error message unclear: '{error_msg}'")
    except Exception as e:
        return print_fail(f"Request failed: {e}")

def run_all_tests():
    """Run all verification tests"""
    print_header("CANDIDATE NAME ENHANCEMENT - VERIFICATION SUITE")
    
    tests = [
        test_health_check,
        test_upload_without_name,
        test_upload_with_empty_name,
        test_upload_with_valid_name,
        test_get_results,
        test_validation_messages,
    ]
    
    results = []
    for test in tests:
        try:
            results.append(test())
        except Exception as e:
            print_fail(f"Test crashed: {e}")
            results.append(False)
    
    print_header("TEST SUMMARY")
    passed = sum(results)
    total = len(results)
    print(f"\nPassed: {passed}/{total}")
    
    if passed == total:
        print("\n🎉 ALL TESTS PASSED! Enhancement is working correctly.")
        return 0
    else:
        print(f"\n⚠️  {total - passed} test(s) failed. Please review the output above.")
        return 1

if __name__ == "__main__":
    sys.exit(run_all_tests())

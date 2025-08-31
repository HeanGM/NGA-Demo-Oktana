#!/usr/bin/env python3
import http.server
import socketserver
import json
import os
import urllib.request
import urllib.parse
from urllib.parse import parse_qs, urlparse

class FileSaveHandler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path == '/save-file':
            print(f"[SERVER] Received POST request to /save-file")
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            
            try:
                data = json.loads(post_data.decode('utf-8'))
                filename = data.get('filename')
                content = data.get('content')
                
                if filename and content:
                    with open(filename, 'w', encoding='utf-8') as f:
                        f.write(content)
                    print(f"[SERVER] Successfully wrote to {filename}")
                    
                    self.send_response(200)
                    self.send_header('Content-type', 'application/json')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                    self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                    self.end_headers()
                    response = json.dumps({'status': 'success'})
                    self.wfile.write(response.encode())
                else:
                    self.send_response(400)
                    self.send_header('Content-type', 'application/json')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.end_headers()
                    response = json.dumps({'error': 'Missing filename or content'})
                    self.wfile.write(response.encode())
                    
            except Exception as e:
                print(f"[SERVER] Exception occurred: {str(e)}")
                self.send_response(500)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                response = json.dumps({'error': str(e)})
                self.wfile.write(response.encode())
        
        elif self.path == '/claude-api':
            print(f"[SERVER] Received POST request to /claude-api")
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            
            try:
                request_data = json.loads(post_data.decode('utf-8'))
                user_message = request_data.get('message')
                print(f"[SERVER] User message: {user_message}")
                
                # API key - replace with your actual key
                API_KEY = 'sk-Zaya72_-mF3CvxTNeu3bdw'
                
                if API_KEY == 'YOUR_OPENAI_API_KEY_HERE':
                    print(f"[SERVER] OpenAI API key not set")
                    self.send_response(200)
                    self.send_header('Content-type', 'application/json')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                    self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                    self.end_headers()
                    response = json.dumps({
                        'content': "I'm currently in demo mode. Please set your OpenAI API key in the server.py file to enable full functionality."
                    })
                    self.wfile.write(response.encode())
                    return
                
                # Load system prompt from file
                try:
                    with open('system_prompt.txt', 'r', encoding='utf-8') as f:
                        system_prompt = f.read().strip()
                except FileNotFoundError:
                    print(f"[SERVER] Warning: system_prompt.txt not found, using default prompt")
                    system_prompt = "You are a helpful AI assistant."
                except Exception as e:
                    print(f"[SERVER] Error reading system prompt: {str(e)}")
                    system_prompt = "You are a helpful AI assistant."
                
                # Prepare the OpenAI API request
                request_data = {
                    "model": "gpt-4o",
                    "messages": [
                        {
                            "role": "system",
                            "content": system_prompt
                        },
                        {
                            "role": "user",
                            "content": user_message
                        }
                    ],
                    "max_tokens": 1024
                }
                
                # Make the request to OpenAI API
                openai_url = 'https://eng-ai-model-gateway.sfproxy.devx-preprod.aws-esvc1-useast2.aws.sfdc.cl/chat/completions'
                openai_headers = {
                    'Content-Type': 'application/json',
                    'Authorization': f'Bearer {API_KEY}'
                }
                
                print(f"[SERVER] Making request to OpenAI API")
                req = urllib.request.Request(
                    openai_url,
                    data=json.dumps(request_data).encode('utf-8'),
                    headers=openai_headers,
                    method='POST'
                )
                
                with urllib.request.urlopen(req) as response:
                    openai_response = response.read().decode('utf-8')
                    response_data = json.loads(openai_response)
                    print(f"[SERVER] OpenAI API response received")
                    
                    if response_data.get('choices') and response_data['choices'][0].get('message'):
                        response_text = response_data['choices'][0]['message']['content']
                        print(f"[SERVER] OpenAI response: {response_text[:100]}...")
                        
                        self.send_response(200)
                        self.send_header('Content-type', 'application/json')
                        self.send_header('Access-Control-Allow-Origin', '*')
                        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                        self.end_headers()
                        response = json.dumps({'content': response_text})
                        self.wfile.write(response.encode())
                    else:
                        raise Exception('Invalid response format from OpenAI API')
                        
            except Exception as e:
                print(f"[SERVER] Error calling OpenAI API: {str(e)}")
                self.send_response(500)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                self.end_headers()
                response = json.dumps({'error': str(e)})
                self.wfile.write(response.encode())
        


        elif self.path == '/api/generate-description':
            # Handle description generation requests
            # API key - replace with your actual key
            API_KEY = 'sk-Zaya72_-mF3CvxTNeu3bdw'
            
            # Check if API key is configured
            if not API_KEY or API_KEY == 'your-openai-api-key-here':
                self.send_response(200)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                self.end_headers()
                response = json.dumps({
                    'description': 'This is a demo description. Please configure your OpenAI API key for dynamic content generation.'
                })
                self.wfile.write(response.encode())
                return
            
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                data = json.loads(post_data.decode('utf-8'))
                
                prompt = data.get('prompt', '')
                max_tokens = data.get('max_tokens', 150)
                
                print(f"[SERVER] Description generation request received")
                
                # Prepare the OpenAI API request
                request_data = {
                    "model": "gpt-4o",
                    "messages": [
                        {
                            "role": "system",
                            "content": "You are a concierge for a hotel. Generate specific, detailed descriptions that explain exactly what each step does. Be concrete, avoid generic language, and provide specific examples. Focus on the actual business process and systems involved."
                        },
                        {
                            "role": "user",
                            "content": prompt
                        }
                    ],
                    "max_tokens": max_tokens,
                    "temperature": 0.3
                }
                
                # Make the request to OpenAI API
                openai_url = 'https://eng-ai-model-gateway.sfproxy.devx-preprod.aws-esvc1-useast2.aws.sfdc.cl/chat/completions'
                openai_headers = {
                    'Content-Type': 'application/json',
                    'Authorization': f'Bearer {API_KEY}'
                }
                
                print(f"[SERVER] Making request to OpenAI API for description generation")
                req = urllib.request.Request(
                    openai_url,
                    data=json.dumps(request_data).encode('utf-8'),
                    headers=openai_headers,
                    method='POST'
                )
                
                with urllib.request.urlopen(req) as response:
                    openai_response = response.read().decode('utf-8')
                    response_data = json.loads(openai_response)
                    print(f"[SERVER] OpenAI API response received for description generation")
                    
                    if response_data.get('choices') and response_data['choices'][0].get('message'):
                        description = response_data['choices'][0]['message']['content'].strip()
                        
                        self.send_response(200)
                        self.send_header('Content-type', 'application/json')
                        self.send_header('Access-Control-Allow-Origin', '*')
                        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                        self.end_headers()
                        response = json.dumps({'description': description})
                        self.wfile.write(response.encode())
                    else:
                        raise Exception('Invalid response format from OpenAI API')
                        
            except Exception as e:
                print(f"[SERVER] Error generating description: {str(e)}")
                self.send_response(500)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                self.end_headers()
                response = json.dumps({'error': str(e)})
                self.wfile.write(response.encode())

        elif self.path == '/api/generate-subtitle':
            # Handle subtitle generation requests
            # API key - replace with your actual key
            API_KEY = 'sk-Zaya72_-mF3CvxTNeu3bdw'
            
            # Check if API key is configured
            if not API_KEY or API_KEY == 'your-openai-api-key-here':
                self.send_response(200)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                self.end_headers()
                response = json.dumps({
                    'subtitle': 'Selected from 10 topics'
                })
                self.wfile.write(response.encode())
                return
            
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                data = json.loads(post_data.decode('utf-8'))
                
                prompt = data.get('prompt', '')
                max_tokens = data.get('max_tokens', 50)
                
                print(f"[SERVER] Subtitle generation request received")
                
                # Prepare the OpenAI API request
                request_data = {
                    "model": "gpt-4o",
                    "messages": [
                        {
                            "role": "system",
                            "content": "You are a customer service AI expert. Generate concise, specific subtitles that clearly describe what each step does. Avoid generic words and be specific about the action or data involved."
                        },
                        {
                            "role": "user",
                            "content": prompt
                        }
                    ],
                    "max_tokens": max_tokens,
                    "temperature": 0.3
                }
                
                # Make the request to OpenAI API
                openai_url = 'https://eng-ai-model-gateway.sfproxy.devx-preprod.aws-esvc1-useast2.aws.sfdc.cl/chat/completions'
                openai_headers = {
                    'Content-Type': 'application/json',
                    'Authorization': f'Bearer {API_KEY}'
                }
                
                print(f"[SERVER] Making request to OpenAI API for subtitle generation")
                req = urllib.request.Request(
                    openai_url,
                    data=json.dumps(request_data).encode('utf-8'),
                    headers=openai_headers,
                    method='POST'
                )
                
                with urllib.request.urlopen(req) as response:
                    openai_response = response.read().decode('utf-8')
                    response_data = json.loads(openai_response)
                    print(f"[SERVER] OpenAI API response received for subtitle generation")
                    
                    if response_data.get('choices') and response_data['choices'][0].get('message'):
                        subtitle = response_data['choices'][0]['message']['content'].strip()
                        
                        self.send_response(200)
                        self.send_header('Content-type', 'application/json')
                        self.send_header('Access-Control-Allow-Origin', '*')
                        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                        self.end_headers()
                        response = json.dumps({'subtitle': subtitle})
                        self.wfile.write(response.encode())
                    else:
                        raise Exception('Invalid response format from OpenAI API')
                        
            except Exception as e:
                print(f"[SERVER] Error generating subtitle: {str(e)}")
                self.send_response(500)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                self.end_headers()
                response = json.dumps({'error': str(e)})
                self.wfile.write(response.encode())

        elif self.path == '/api/generate-batch-descriptions':
            # Handle batch description generation requests
            # API key - replace with your actual key
            API_KEY = 'sk-Zaya72_-mF3CvxTNeu3bdw'
            
            # Check if API key is configured
            if not API_KEY or API_KEY == 'your-openai-api-key-here':
                self.send_response(200)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                self.end_headers()
                response = json.dumps({
                    'descriptions': {
                        'topic': 'Classified customer inquiry as "Room Services" to route to appropriate handling workflow.',
                        'action_0': 'Executed "Get Room Service Menu" workflow to process customer request.',
                        'variable': 'Used variables: guest_name, room_number, dietary_preferences',
                        'retrieval': '"...Our room service menu includes breakfast, lunch, dinner, and late-night options..."',
                        'output': 'Formatted response as Text Response for optimal delivery.'
                    },
                    'subtitles': {
                        'topic': 'Selected from 10 topics',
                        'action_0': 'Selected from 25 actions',
                        'variable': '2 local and 1 global variables',
                        'retrieval': 'Hotel Services Guide',
                        'output': 'Response format optimized'
                    }
                })
                self.wfile.write(response.encode())
                return
            
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                data = json.loads(post_data.decode('utf-8'))
                
                prompt = data.get('prompt', '')
                steps = data.get('steps', [])
                max_tokens = data.get('max_tokens', 500)
                
                print(f"[SERVER] Batch description generation request received for {len(steps)} steps")
                
                # Prepare the OpenAI API request
                request_data = {
                    "model": "gpt-4o",
                    "messages": [
                        {
                            "role": "system",
                            "content": "You are a customer service AI expert. Generate specific, detailed descriptions and concise subtitles for multiple interaction steps. You must respond with valid JSON containing 'descriptions' and 'subtitles' objects. Be concrete, avoid generic language, and provide specific examples."
                        },
                        {
                            "role": "user",
                            "content": prompt
                        }
                    ],
                    "max_tokens": max_tokens,
                    "temperature": 0.3
                }
                
                # Make the request to OpenAI API
                openai_url = 'https://eng-ai-model-gateway.sfproxy.devx-preprod.aws-esvc1-useast2.aws.sfdc.cl/chat/completions'
                openai_headers = {
                    'Content-Type': 'application/json',
                    'Authorization': f'Bearer {API_KEY}'
                }
                
                print(f"[SERVER] Making request to OpenAI API for batch description generation")
                req = urllib.request.Request(
                    openai_url,
                    data=json.dumps(request_data).encode('utf-8'),
                    headers=openai_headers,
                    method='POST'
                )
                
                with urllib.request.urlopen(req) as response:
                    openai_response = response.read().decode('utf-8')
                    response_data = json.loads(openai_response)
                    print(f"[SERVER] OpenAI API response received for batch description generation")
                    
                    if response_data.get('choices') and response_data['choices'][0].get('message'):
                        response_text = response_data['choices'][0]['message']['content'].strip()
                        
                        # Try to parse JSON response
                        try:
                            # Extract JSON from the response (in case there's extra text)
                            import re
                            json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
                            if json_match:
                                json_str = json_match.group()
                                parsed_response = json.loads(json_str)
                                
                                # Validate required fields
                                if 'descriptions' not in parsed_response:
                                    parsed_response['descriptions'] = {}
                                if 'subtitles' not in parsed_response:
                                    parsed_response['subtitles'] = {}
                                
                                self.send_response(200)
                                self.send_header('Content-type', 'application/json')
                                self.send_header('Access-Control-Allow-Origin', '*')
                                self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                                self.end_headers()
                                response = json.dumps(parsed_response)
                                self.wfile.write(response.encode())
                            else:
                                raise Exception('No JSON found in response')
                                
                        except json.JSONDecodeError as e:
                            print(f"[SERVER] JSON parsing error: {str(e)}")
                            # Generate fallback descriptions
                            fallback_descriptions = {}
                            fallback_subtitles = {}
                            
                            for step in steps:
                                key = f"action_{step['index']}" if step['type'] == 'action' else step['type']
                                # Format the value to use valid topics/actions
                                if step['type'] == 'topic':
                                    formatted_value = self.format_topic_name(step['value'])
                                    fallback_descriptions[key] = f"Classified customer inquiry as '{formatted_value}' to route to appropriate handling workflow."
                                    fallback_subtitles[key] = f"Selected from {len(self.get_valid_topics())} topics"
                                elif step['type'] == 'action':
                                    formatted_value = self.format_action_name(step['value'])
                                    fallback_descriptions[key] = f"Executed '{formatted_value}' workflow to process customer request."
                                    fallback_subtitles[key] = f"Selected from {len(self.get_valid_actions())} actions"
                                elif step['type'] == 'variable':
                                    # Simulate variable names
                                    variables = ['guest_name', 'room_number', 'preferences']
                                    variable_names = ', '.join(variables[:2])  # Show first 2
                                    fallback_descriptions[key] = f"Used variables: {variable_names}"
                                    fallback_subtitles[key] = f"2 local and 1 global variables"
                                elif step['type'] == 'retrieval':
                                    fallback_descriptions[key] = '"...Our hotel services include room service, spa treatments, and local recommendations..."'
                                    fallback_subtitles[key] = "Hotel Services Guide"
                                else:
                                    formatted_value = step['value']
                                    fallback_descriptions[key] = f"Processed {step['type']}: {formatted_value}"
                                    fallback_subtitles[key] = f"{step['type']} processed"
                            
                            fallback_response = {
                                'descriptions': fallback_descriptions,
                                'subtitles': fallback_subtitles
                            }
                            
                            self.send_response(200)
                            self.send_header('Content-type', 'application/json')
                            self.send_header('Access-Control-Allow-Origin', '*')
                            self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                            self.end_headers()
                            response = json.dumps(fallback_response)
                            self.wfile.write(response.encode())
                    else:
                        raise Exception('Invalid response format from OpenAI API')
                        
            except Exception as e:
                print(f"[SERVER] Error generating batch descriptions: {str(e)}")
                self.send_response(500)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                self.end_headers()
                response = json.dumps({'error': str(e)})
                self.wfile.write(response.encode())

        elif self.path == '/generate-trace-events':
            print(f"[SERVER] Received POST request to /generate-trace-events")
            
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                request_data = json.loads(post_data.decode('utf-8'))
                prompt = request_data.get('prompt')
                print(f"[SERVER] Trace events prompt: {prompt}")
                
                # API key - replace with your actual key
                API_KEY = 'sk-Zaya72_-mF3CvxTNeu3bdw'
                
                if API_KEY == 'YOUR_OPENAI_API_KEY_HERE' or not API_KEY:
                    print(f"[SERVER] OpenAI API key not set, using fallback events")
                    self.send_response(200)
                    self.send_header('Content-type', 'application/json')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                    self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                    self.end_headers()
                    
                    # Generate realistic fallback events based on the prompt context
                    fallback_events = [
                        {
                            "name": "recognizeIntentFromUtterance",
                            "duration": 45,
                            "startTime": 30,
                            "children": []
                        },
                        {
                            "name": "analyzeConversationContext",
                            "duration": 35,
                            "startTime": 120,
                            "children": []
                        },
                        {
                            "name": "extractEntities",
                            "duration": 40,
                            "startTime": 200,
                            "children": [
                                {
                                    "name": "validateEntities",
                                    "duration": 18,
                                    "startTime": 210,
                                    "children": []
                                }
                            ]
                        },
                        {
                            "name": "processBusinessLogic",
                            "duration": 55,
                            "startTime": 280,
                            "children": [
                                {
                                    "name": "applyBusinessRules",
                                    "duration": 25,
                                    "startTime": 290,
                                    "children": []
                                }
                            ]
                        },
                        {
                            "name": "formatResponse",
                            "duration": 30,
                            "startTime": 360,
                            "children": []
                        }
                    ]
                    
                    response = json.dumps({'events': fallback_events})
                    self.wfile.write(response.encode())
                    return
                
                # Prepare the OpenAI API request with af-script.yaml context
                system_prompt = """You are a technical expert in AI agent execution traces for hotel concierge agents. 

Available Topics from af-script.yaml:
- room_services: Handle room service, housekeeping, and room-related requests
- dining_reservations: Handle dining reservations and restaurant recommendations  
- spa_wellness: Handle spa services and wellness activities
- transportation_services: Handle transportation and travel assistance
- local_attractions: Provide information about local attractions and entertainment
- hotel_amenities: Provide information about hotel amenities and facilities
- billing_questions: Handle billing inquiries and payment questions
- general_inquiries: Answer general questions about Marriott policies and services
- emergency_assistance: Handle emergency situations and urgent assistance requests
- Off_Topic: Redirect off-topic discussions to hotel services

Available Actions by Topic:
- room_services: Get_Room_Service_Menu, Request_Housekeeping, Update_Guest_Preferences
- dining_reservations: Get_Restaurant_Availability, Get_Restaurant_Recommendations, Cancel_Dining_Reservation
- spa_wellness: Get_Spa_Services, Book_Spa_Appointment, Get_Wellness_Activities
- transportation_services: Request_Airport_Transfer, Get_Local_Transportation, Book_Car_Service
- local_attractions: Get_Local_Attractions, Book_Attraction_Tickets, Get_Event_Recommendations
- hotel_amenities: Get_Hotel_Amenities, Reserve_Facility, Get_Business_Services
- billing_questions: Get_Guest_Billing, Process_Payment, Dispute_Charge
- emergency_assistance: Emergency_Contact, Medical_Assistance
- general_inquiries: Get_General_Information
- Off_Topic: Redirect_To_Hotel_Services

Generate realistic execution events that complement the specific interaction details provided. Return only valid JSON arrays with the specified format."""

                request_data = {
                    "model": "gpt-4o",
                    "messages": [
                        {
                            "role": "system",
                            "content": system_prompt
                        },
                        {
                            "role": "user",
                            "content": prompt
                        }
                    ],
                    "max_tokens": 500,
                    "temperature": 0.3
                }
                
                # Make the API request
                req = urllib.request.Request(
                    'https://api.openai.com/v1/chat/completions',
                    data=json.dumps(request_data).encode('utf-8'),
                    headers={
                        'Content-Type': 'application/json',
                        'Authorization': f'Bearer {API_KEY}'
                    }
                )
                
                with urllib.request.urlopen(req) as response:
                    response_data = json.loads(response.read().decode('utf-8'))
                    content = response_data['choices'][0]['message']['content']
                    
                    # Try to parse the JSON response
                    try:
                        events = json.loads(content)
                        if isinstance(events, list):
                            # Validate and clean the events
                            cleaned_events = []
                            for event in events:
                                if isinstance(event, dict) and 'name' in event:
                                    cleaned_event = {
                                        'name': event.get('name', 'Unknown Event'),
                                        'duration': max(10, min(200, event.get('duration', 50))),
                                        'startTime': max(0, event.get('startTime', 0)),
                                        'children': event.get('children', [])
                                    }
                                    cleaned_events.append(cleaned_event)
                            
                            self.send_response(200)
                            self.send_header('Content-type', 'application/json')
                            self.send_header('Access-Control-Allow-Origin', '*')
                            self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                            self.end_headers()
                            response = json.dumps({'events': cleaned_events})
                            self.wfile.write(response.encode())
                        else:
                            raise ValueError("Response is not a list")
                    except (json.JSONDecodeError, ValueError) as e:
                        print(f"[SERVER] Error parsing LLM response: {str(e)}")
                        # Return fallback events
                        self.send_response(200)
                        self.send_header('Content-type', 'application/json')
                        self.send_header('Access-Control-Allow-Origin', '*')
                        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                        self.end_headers()
                        response = json.dumps({
                            'events': [
                                {
                                    "name": "recognizeIntentFromUtterance",
                                    "duration": 45,
                                    "startTime": 30,
                                    "children": []
                                },
                                {
                                    "name": "analyzeConversationContext",
                                    "duration": 35,
                                    "startTime": 120,
                                    "children": []
                                },
                                {
                                    "name": "extractEntities",
                                    "duration": 40,
                                    "startTime": 200,
                                    "children": [
                                        {
                                            "name": "validateEntities",
                                            "duration": 18,
                                            "startTime": 210,
                                            "children": []
                                        }
                                    ]
                                }
                            ]
                        })
                        self.wfile.write(response.encode())
                
                # Dynamic trace events generation complete
                        
            except Exception as e:
                print(f"[SERVER] Exception occurred: {str(e)}")
                self.send_response(500)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                response = json.dumps({'error': str(e)})
                self.wfile.write(response.encode())

        elif self.path == '/simulator-api':
            print(f"[SERVER] Received POST request to /simulator-api")
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            
            try:
                request_data = json.loads(post_data.decode('utf-8'))
                user_message = request_data.get('message')
                conversation_history = request_data.get('conversation_history', [])
                print(f"[SERVER] User message: {user_message}")
                
                # API key - replace with your actual key
                API_KEY = 'sk-Zaya72_-mF3CvxTNeu3bdw'
                
                if API_KEY == 'YOUR_OPENAI_API_KEY_HERE':
                    print(f"[SERVER] OpenAI API key not set")
                    self.send_response(200)
                    self.send_header('Content-type', 'application/json')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                    self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                    self.end_headers()
                    demo_interaction_details = {
                        'topic': 'General Inquiries',
                        'actions': ['Process Request'],
                        'variables': [],
                        'retrieval': 'None',
                        'output': 'Demo'
                    }
                    
                    response = json.dumps({
                        'response': "I'm currently in demo mode. Please set your OpenAI API key in the server.py file to enable full functionality.",
                        'interaction_details': demo_interaction_details,
                        'summary': 'The agent provided a demo response indicating that the API key needs to be configured.',
                        'descriptions': {
                            'topic': 'Classified customer inquiry as "General Inquiries" to route to appropriate handling workflow.',
                            'action_0': 'Executed "Process Request" workflow to process customer request.',
                            'variable': 'No variables used in this interaction.',
                            'retrieval': 'No external data retrieved for this response.',
                            'output': 'Formatted response as Demo for optimal delivery.'
                        },
                        'subtitles': {
                            'topic': 'Selected from 10 topics',
                            'action_0': 'Selected from 25 actions',
                            'variable': '0 local and 0 global variables',
                            'retrieval': 'No document accessed',
                            'output': 'Response format optimized'
                        }
                    })
                    self.wfile.write(response.encode())
                    return
                
                # Load simulator prompt from file
                try:
                    with open('simulator_prompt.txt', 'r', encoding='utf-8') as f:
                        simulator_prompt = f.read().strip()
                except FileNotFoundError:
                    print(f"[SERVER] Warning: simulator_prompt.txt not found, using default prompt")
                    simulator_prompt = "You are a customer service AI assistant. Respond to the customer's message and provide structured interaction details."
                except Exception as e:
                    print(f"[SERVER] Error reading simulator prompt: {str(e)}")
                    simulator_prompt = "You are a customer service AI assistant. Respond to the customer's message and provide structured interaction details."
                
                # Build conversation context
                conversation_context = ""
                if conversation_history:
                    conversation_context = "Previous conversation:\n"
                    for msg in conversation_history[-5:]:  # Last 5 messages for context
                        role = "Customer" if msg.get('role') == 'user' else "Agent"
                        conversation_context += f"{role}: {msg.get('content', '')}\n"
                    conversation_context += "\n"
                
                # Create the full prompt with descriptions and subtitles included
                valid_topics = self.get_valid_topics()
                valid_actions = self.get_valid_actions()
                
                full_prompt = f"""{simulator_prompt}

{conversation_context}Customer message: {user_message}

CRITICAL: You MUST ONLY use the exact topics and actions listed below. DO NOT create, invent, or use any other topics or actions.

VALID TOPICS (copy exactly one of these):
{', '.join(valid_topics)}

VALID ACTIONS (copy exactly from this list, you can use multiple):
{', '.join(valid_actions)}

CRITICAL RULES:
- For topic: Choose EXACTLY ONE from the valid topics list above
- For actions: Choose 1-3 actions from the valid actions list above
- DO NOT modify, change, or create new topics or actions
- DO NOT use generic terms like "Search", "Compile", "Process", etc.
- If unsure, use "General Inquiries" for topic and "Process Request" for actions

EXAMPLE CORRECT RESPONSE:
{{
  "interaction_details": {{
    "topic": "Local Attractions",
    "actions": ["Get Local Attractions", "Book Attraction Tickets"],
    "variables": ["guest_preferences", "current_location"],
    "retrieval": "Local attractions database",
    "output": "Structured response with attraction options"
  }}
}}

EXAMPLE INCORRECT (DO NOT DO THIS):
{{
  "interaction_details": {{
    "topic": "Search Local Attractions",  // WRONG - not in valid list
    "actions": ["Search Local Attractions", "Compile Activity List"],  // WRONG - not in valid list
    "variables": ["guest_preferences", "current_location"],
    "retrieval": "Local attractions database",
    "output": "Structured response with attraction options"
  }}
}}

Please respond with a JSON object containing:
1. 'response': Your helpful response to the customer
2. 'interaction_details': Object with topic, actions (array), variables (array), retrieval, and output
   - topic: Must be EXACTLY one of the valid topics listed above
   - actions: Array of 1-3 valid actions from the list above
3. 'summary': A 2-sentence summary of the interaction
4. 'descriptions': Object with descriptions for each step (topic, action_0, action_1, etc., variable, retrieval, output)
5. 'subtitles': Object with subtitles for each step (topic, action_0, action_1, etc., variable, retrieval, output)

For descriptions: Be specific about what each step does, mention systems involved, keep under 50 words
For subtitles: Be specific about the action/data, keep under 40 characters, avoid generic words

REMEMBER: Only use the exact topics and actions from the lists above. No exceptions."""
                
                # Prepare the OpenAI API request
                request_data = {
                    "model": "gpt-4o",
                    "messages": [
                        {
                            "role": "system",
                            "content": "You are a Hotel Concierge AI assistant. You must respond with valid JSON containing 'response', 'interaction_details', 'summary', 'descriptions', and 'subtitles' fields. The interaction_details should include topic, actions (array), variables (array), retrieval, and output. CRITICAL: You MUST ONLY use topics and actions that are explicitly provided in the valid lists. DO NOT create, invent, modify, or use any other topics or actions. If you see a list of valid topics and actions, you must copy them exactly. Generate specific, detailed descriptions and concise subtitles for each step."
                        },
                        {
                            "role": "user",
                            "content": full_prompt
                        }
                    ],
                    "max_tokens": 2000,
                    "temperature": 0.7
                }
                
                # Make the request to OpenAI API
                openai_url = 'https://eng-ai-model-gateway.sfproxy.devx-preprod.aws-esvc1-useast2.aws.sfdc.cl/chat/completions'
                openai_headers = {
                    'Content-Type': 'application/json',
                    'Authorization': f'Bearer {API_KEY}'
                }
                
                print(f"[SERVER] Making request to OpenAI API for simulator")
                req = urllib.request.Request(
                    openai_url,
                    data=json.dumps(request_data).encode('utf-8'),
                    headers=openai_headers,
                    method='POST'
                )
                
                with urllib.request.urlopen(req) as response:
                    openai_response = response.read().decode('utf-8')
                    response_data = json.loads(openai_response)
                    print(f"[SERVER] OpenAI API response received for simulator")
                    
                    if response_data.get('choices') and response_data['choices'][0].get('message'):
                        response_text = response_data['choices'][0]['message']['content']
                        print(f"[SERVER] OpenAI response: {response_text[:200]}...")
                        
                        # Try to parse JSON response
                        try:
                            # Extract JSON from the response (in case there's extra text)
                            import re
                            json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
                            if json_match:
                                json_str = json_match.group()
                                parsed_response = json.loads(json_str)
                                
                                # Validate required fields and provide fallbacks
                                if 'response' not in parsed_response:
                                    parsed_response['response'] = response_text
                                else:
                                    # Ensure response field contains only text, not JSON
                                    response_content = parsed_response['response']
                                    if isinstance(response_content, str) and response_content.strip().startswith('{'):
                                        # If response contains JSON, extract just the text part
                                        try:
                                            # Try to parse as JSON and extract a text field
                                            json_response = json.loads(response_content)
                                            if 'text' in json_response:
                                                parsed_response['response'] = json_response['text']
                                            elif 'message' in json_response:
                                                parsed_response['response'] = json_response['message']
                                            elif 'content' in json_response:
                                                parsed_response['response'] = json_response['content']
                                            else:
                                                # If no clear text field, use the original response_text
                                                parsed_response['response'] = response_text
                                        except json.JSONDecodeError:
                                            # If it's not valid JSON, use the original response_text
                                            parsed_response['response'] = response_text
                                if 'interaction_details' not in parsed_response:
                                    parsed_response['interaction_details'] = {
                                        'topic': 'General Inquiry',
                                        'actions': ['Process Request'],
                                        'variables': [],
                                        'retrieval': 'None',
                                        'output': 'Text Response'
                                    }
                                if 'summary' not in parsed_response:
                                    parsed_response['summary'] = 'The agent processed the customer request and provided a helpful response.'
                                
                                # Format topic and actions to use valid values from af-script.yaml
                                if 'interaction_details' in parsed_response:
                                    # Format topic
                                    if 'topic' in parsed_response['interaction_details']:
                                        parsed_response['interaction_details']['topic'] = self.format_topic_name(
                                            parsed_response['interaction_details']['topic']
                                        )
                                    
                                    # Format actions
                                    if 'actions' in parsed_response['interaction_details']:
                                        formatted_actions = []
                                        for action in parsed_response['interaction_details']['actions']:
                                            formatted_actions.append(self.format_action_name(action))
                                        parsed_response['interaction_details']['actions'] = formatted_actions
                                
                                # Generate fallback descriptions and subtitles if not provided
                                if 'descriptions' not in parsed_response:
                                    parsed_response['descriptions'] = self.generate_fallback_descriptions(parsed_response['interaction_details'])
                                if 'subtitles' not in parsed_response:
                                    parsed_response['subtitles'] = self.generate_fallback_subtitles(parsed_response['interaction_details'])
                                
                                self.send_response(200)
                                self.send_header('Content-type', 'application/json')
                                self.send_header('Access-Control-Allow-Origin', '*')
                                self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                                self.end_headers()
                                response = json.dumps(parsed_response)
                                self.wfile.write(response.encode())
                            else:
                                # Fallback if no JSON found
                                fallback_interaction_details = {
                                    'topic': 'General Inquiries',
                                    'actions': ['Process Request'],
                                    'variables': [],
                                    'retrieval': 'None',
                                    'output': 'Text Response'
                                }
                                
                                # Ensure response_text is not JSON
                                clean_response = response_text
                                if isinstance(response_text, str) and response_text.strip().startswith('{'):
                                    try:
                                        json_response = json.loads(response_text)
                                        if 'text' in json_response:
                                            clean_response = json_response['text']
                                        elif 'message' in json_response:
                                            clean_response = json_response['message']
                                        elif 'content' in json_response:
                                            clean_response = json_response['content']
                                        else:
                                            clean_response = "I apologize, but I'm having trouble processing your request. Please try again."
                                    except json.JSONDecodeError:
                                        clean_response = "I apologize, but I'm having trouble processing your request. Please try again."
                                
                                fallback_response = {
                                    'response': clean_response,
                                    'interaction_details': fallback_interaction_details,
                                    'summary': 'The agent processed the customer request and provided a helpful response.',
                                    'descriptions': self.generate_fallback_descriptions(fallback_interaction_details),
                                    'subtitles': self.generate_fallback_subtitles(fallback_interaction_details)
                                }
                                self.send_response(200)
                                self.send_header('Content-type', 'application/json')
                                self.send_header('Access-Control-Allow-Origin', '*')
                                self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                                self.end_headers()
                                response = json.dumps(fallback_response)
                                self.wfile.write(response.encode())
                                
                        except json.JSONDecodeError as e:
                            print(f"[SERVER] JSON parsing error: {str(e)}")
                            # Fallback response
                            fallback_interaction_details = {
                                'topic': 'General Inquiries',
                                'actions': ['Process Request'],
                                'variables': [],
                                'retrieval': 'None',
                                'output': 'Text Response'
                            }
                            
                            fallback_response = {
                                'response': response_text,
                                'interaction_details': fallback_interaction_details,
                                'summary': 'The agent processed the customer request and provided a helpful response.',
                                'descriptions': self.generate_fallback_descriptions(fallback_interaction_details),
                                'subtitles': self.generate_fallback_subtitles(fallback_interaction_details)
                            }
                            self.send_response(200)
                            self.send_header('Content-type', 'application/json')
                            self.send_header('Access-Control-Allow-Origin', '*')
                            self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                            self.end_headers()
                            response = json.dumps(fallback_response)
                            self.wfile.write(response.encode())
                    else:
                        raise Exception('Invalid response format from OpenAI API')
                        
            except Exception as e:
                print(f"[SERVER] Error calling OpenAI API for simulator: {str(e)}")
                self.send_response(500)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                self.end_headers()
                response = json.dumps({'error': str(e)})
                self.wfile.write(response.encode())
        
        else:
            print(f"[SERVER] 404 for path: {self.path}")
            self.send_response(404)
            self.end_headers()
    
    def do_OPTIONS(self):
        # Handle CORS preflight requests
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def get_valid_topics(self):
        """Get valid topics from af-script.yaml"""
        return [
            "Room Services",
            "Dining Reservations", 
            "Spa Wellness",
            "Transportation Services",
            "Local Attractions",
            "Hotel Amenities",
            "Billing Questions",
            "General Inquiries",
            "Emergency Assistance",
            "Off Topic"
        ]
    
    def get_valid_actions(self):
        """Get valid actions from af-script.yaml"""
        return [
            "Set Topic",
            "Get Room Service Menu",
            "Request Housekeeping",
            "Update Guest Preferences",
            "Get Restaurant Availability",
            "Get Restaurant Recommendations",
            "Cancel Dining Reservation",
            "Get Spa Services",
            "Book Spa Appointment",
            "Get Wellness Activities",
            "Request Airport Transfer",
            "Get Local Transportation",
            "Book Car Service",
            "Get Local Attractions",
            "Book Attraction Tickets",
            "Get Event Recommendations",
            "Get Hotel Amenities",
            "Reserve Facility",
            "Get Business Services",
            "Get Guest Billing",
            "Process Payment",
            "Dispute Charge",
            "Emergency Contact",
            "Medical Assistance"
        ]
    
    def format_topic_name(self, topic):
        """Format topic name to proper capitalization without underscores"""
        if not topic:
            return "General Inquiries"
        
        # Convert to proper capitalization and replace underscores with spaces
        formatted = topic.replace('_', ' ').title()
        
        # Check if it's a valid topic, if not return a default
        valid_topics = self.get_valid_topics()
        if formatted not in valid_topics:
            return "General Inquiries"
        
        return formatted
    
    def format_action_name(self, action):
        """Format action name to proper capitalization without underscores"""
        if not action:
            return "Process Request"
        
        # Convert to proper capitalization and replace underscores with spaces
        formatted = action.replace('_', ' ').title()
        
        # Check if it's a valid action, if not return a default
        valid_actions = self.get_valid_actions()
        if formatted not in valid_actions:
            return "Process Request"
        
        return formatted

    def generate_fallback_descriptions(self, interaction_details):
        """Generate fallback descriptions for all interaction steps"""
        descriptions = {}
        
        # Topic description
        topic = self.format_topic_name(interaction_details.get('topic', 'General'))
        descriptions['topic'] = f"Classified customer inquiry as '{topic}' to route to appropriate handling workflow."
        
        # Action descriptions
        actions = interaction_details.get('actions', [])
        for i, action in enumerate(actions):
            formatted_action = self.format_action_name(action)
            descriptions[f'action_{i}'] = f"Executed '{formatted_action}' workflow to process customer request."
        
        # Variable description - show variable names
        variables = interaction_details.get('variables', [])
        if variables:
            variable_names = ', '.join(variables)
            descriptions['variable'] = f"Used variables: {variable_names}"
        else:
            descriptions['variable'] = "No variables used in this interaction."
        
        # Retrieval description - show retrieved text chunk
        retrieval = interaction_details.get('retrieval', 'None')
        if retrieval and retrieval != 'None':
            # Simulate a text chunk with ellipses
            descriptions['retrieval'] = f'"...{retrieval}..."'
        else:
            descriptions['retrieval'] = "No external data retrieved for this response."
        
        # Output description
        output = interaction_details.get('output', 'Text Response')
        descriptions['output'] = f"Formatted response as {output} for optimal delivery."
        
        return descriptions
    
    def generate_fallback_subtitles(self, interaction_details):
        """Generate fallback subtitles for all interaction steps"""
        subtitles = {}
        
        # Get valid topics and actions for counts
        valid_topics = self.get_valid_topics()
        valid_actions = self.get_valid_actions()
        
        # Topic subtitle - show count of available topics
        subtitles['topic'] = f"Selected from {len(valid_topics)} topics"
        
        # Action subtitles - show count of available actions
        actions = interaction_details.get('actions', [])
        for i, action in enumerate(actions):
            subtitles[f'action_{i}'] = f"Selected from {len(valid_actions)} actions"
        
        # Variable subtitle - show local and global variable counts
        variables = interaction_details.get('variables', [])
        if variables:
            # Simulate some local and global variables
            local_count = min(len(variables), 2)  # Assume first 2 are local
            global_count = max(0, len(variables) - 2)  # Rest are global
            subtitles['variable'] = f"{local_count} local and {global_count} global variables"
        else:
            subtitles['variable'] = "0 local and 0 global variables"
        
        # Retrieval subtitle - show document title
        retrieval = interaction_details.get('retrieval', 'None')
        if retrieval and retrieval != 'None':
            subtitles['retrieval'] = f"Hotel Services Guide"
        else:
            subtitles['retrieval'] = "No document accessed"
        
        # Output subtitle
        output = interaction_details.get('output', 'Text Response')
        subtitles['output'] = f"Response format optimized"
        
        return subtitles

if __name__ == "__main__":
    PORT = 3003
    Handler = FileSaveHandler
    
    with socketserver.TCPServer(("", PORT), Handler) as httpd:
        print(f"Server running at http://localhost:{PORT}")
        print("Press Ctrl+C to stop the server")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down server...")
            httpd.shutdown()

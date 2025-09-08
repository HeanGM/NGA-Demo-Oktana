#!/usr/bin/env python3
import http.server
import socketserver
import json
import os
import urllib.request
import urllib.parse
import re
from urllib.parse import parse_qs, urlparse
from config import Config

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
                is_canvas_modification = request_data.get('isCanvasModification', False)
                print(f"[SERVER] User message: {user_message}")
                print(f"[SERVER] Canvas modification: {is_canvas_modification}")
                
                # API key - replace with your actual key
                API_KEY = Config.OPENAI_API_KEY
                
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
                max_tokens = 3000 if is_canvas_modification else 1024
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
                    "max_tokens": max_tokens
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
                
                try:
                    with urllib.request.urlopen(req, timeout=25) as response:
                        openai_response = response.read().decode('utf-8')
                        response_data = json.loads(openai_response)
                        print(f"[SERVER] OpenAI API response received")
                except (urllib.error.URLError, urllib.error.HTTPError, json.JSONDecodeError) as e:
                    print(f"[SERVER] API request failed: {e}")
                    self.send_response(200)
                    self.send_header('Content-type', 'application/json')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                    self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                    self.end_headers()
                    response = json.dumps({
                        'content': "I'm having trouble connecting to the AI service. Please try again in a moment."
                    })
                    self.wfile.write(response.encode())
                    return
                
                if response_data.get('choices') and response_data['choices'][0].get('message'):
                    response_text = response_data['choices'][0]['message']['content']
                    print(f"[SERVER] OpenAI response: {response_text[:100]}...")
                    
                    # Parse response for canvas modifications
                    modified_blocks = None
                    if is_canvas_modification:
                        print(f"[SERVER] Attempting to extract modified blocks from response")
                        print(f"[SERVER] Response text length: {len(response_text)}")
                        print(f"[SERVER] Response text preview: {response_text[:500]}...")
                        modified_blocks = self.extract_modified_blocks(response_text)
                        if modified_blocks:
                            print(f"[SERVER] Extracted modified blocks: {len(modified_blocks.get('blocks', []))} blocks")
                        else:
                            print(f"[SERVER] No modified blocks found in response")
                        
                        self.send_response(200)
                        self.send_header('Content-type', 'application/json')
                        self.send_header('Access-Control-Allow-Origin', '*')
                        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                        self.end_headers()
                        
                        response_json = {'content': response_text}
                        if modified_blocks:
                            response_json['modifiedBlocks'] = modified_blocks
                            
                        response = json.dumps(response_json)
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
            API_KEY = Config.OPENAI_API_KEY
            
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
                            "content": "You are a Lennar Homes customer service expert. Generate specific, detailed descriptions that explain exactly what each step does. Be concrete, avoid generic language, and provide specific examples. Focus on the actual home construction business process and systems involved."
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
                
                with urllib.request.urlopen(req, timeout=25) as response:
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
            API_KEY = Config.OPENAI_API_KEY
            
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
                            "content": "You are a Lennar Homes customer service AI expert. Generate concise, specific subtitles that clearly describe what each step does. Avoid generic words and be specific about the home construction action or data involved."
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
                
                with urllib.request.urlopen(req, timeout=25) as response:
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
            API_KEY = Config.OPENAI_API_KEY
            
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
                            "content": "You are a Lennar Homes customer service AI expert. Generate specific, detailed descriptions and concise subtitles for multiple interaction steps. You must respond with valid JSON containing 'descriptions' and 'subtitles' objects. Be concrete, avoid generic language, and provide specific examples related to home construction services."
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
                
                with urllib.request.urlopen(req, timeout=25) as response:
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
                                    variables = ['CustomerRecordId', 'HomeModel', 'CommunityLocation']
                                    variable_names = ', '.join(variables[:2])  # Show first 2
                                    fallback_descriptions[key] = f"Used variables: {variable_names}"
                                    fallback_subtitles[key] = f"2 local and 1 global variables"
                                elif step['type'] == 'retrieval':
                                    fallback_descriptions[key] = '"...Lennar Homes offers construction progress updates, design center appointments, and warranty services..."'
                                    fallback_subtitles[key] = "Lennar Customer Service Guide"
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
                API_KEY = Config.OPENAI_API_KEY
                
                if not API_KEY or API_KEY == 'your-openai-api-key-here':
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
                
                # Load af-script.yaml context for detailed system prompt
                try:
                    with open('af-script.yaml', 'r') as f:
                        af_script_content = f.read().strip()
                except FileNotFoundError:
                    af_script_content = "# AF Script content not available"
                except Exception as e:
                    print(f"[SERVER] Error reading af-script.yaml: {str(e)}")
                    af_script_content = "# AF Script content not available"

                system_prompt = f"""You are a technical expert in AI agent execution traces for Lennar Homes customer service agents. You must generate comprehensive trace data including both events and detailed span information for each event.

CONTEXT FROM AF-SCRIPT.YAML:
{af_script_content}

IMPORTANT REQUIREMENTS:
1. MUST include ALL steps from interaction details (topic classification, each action, variables processing, retrieval, output)
2. Generate additional realistic processing events to show complete execution flow
3. Each event needs comprehensive span details for debugging panel
4. Events should be Lennar Homes home construction domain specific when relevant

RESPONSE FORMAT - Return ONLY valid JSON with this exact structure:
{{
  "events": [
    {{
      "name": "eventName",
      "duration": 50,
      "startTime": 100,
      "children": [],
      "spanDetails": {{
        "instructions": "System prompt or instructions for this step (for LLM events only, None for others)",
        "input": "What data/context was provided to this step",
        "output": "What this step produced or determined",
        "attributes": {{
          "Topic": "from interaction details if applicable",
          "Action Name": "from interaction details if applicable", 
          "Variables": "list of variables processed",
          "Status": "Success/Error",
          "Agent ID": "Agentforce_Lennar_Customer_Service_001",
          "Model": "gpt-4o (for LLM steps)",
          "Duration": "actual duration",
          "Confidence": "0.95 (for ML steps)",
          "Data Sources": "what systems were queried"
        }}
      }}
    }}
  ]
}}

Generate realistic, detailed content that matches the specific interaction context provided."""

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
                    "max_tokens": 1000,  # Reduced for faster response
                    "temperature": 0.3,   # Lower temperature for more consistent, faster generation
                    "top_p": 0.9,        # Add top_p for faster sampling
                    "presence_penalty": 0.1,  # Small penalty to avoid repetition
                    "frequency_penalty": 0.1   # Small penalty for variety
                }
                
                # Make the request to OpenAI API
                openai_url = 'https://eng-ai-model-gateway.sfproxy.devx-preprod.aws-esvc1-useast2.aws.sfdc.cl/chat/completions'
                openai_headers = {
                    'Content-Type': 'application/json',
                    'Authorization': f'Bearer {API_KEY}'
                }
                
                print(f"[SERVER] Making request to OpenAI API for trace events generation")
                req = urllib.request.Request(
                    openai_url,
                    data=json.dumps(request_data).encode('utf-8'),
                    headers=openai_headers,
                    method='POST'
                )
                
                with urllib.request.urlopen(req, timeout=25) as response:
                    openai_response = response.read().decode('utf-8')
                    response_data = json.loads(openai_response)
                    print(f"[SERVER] OpenAI API response received for trace events generation")
                    content = response_data['choices'][0]['message']['content']
                    print(f"[SERVER] Generated trace events content: {content}")
                    
                    # Try to parse the JSON response
                    try:
                        response_data = json.loads(content)
                        
                        # Handle both new comprehensive format and legacy format
                        if isinstance(response_data, dict) and 'events' in response_data:
                            # New comprehensive format
                            events = response_data['events']
                        elif isinstance(response_data, list):
                            # Legacy format - just events array
                            events = response_data
                        else:
                            raise ValueError("Invalid response format")
                        
                        if isinstance(events, list) and len(events) > 0:
                            # Validate and clean the comprehensive events with span details
                            def clean_children(children):
                                if not isinstance(children, list):
                                    return []
                                cleaned_children = []
                                for child in children:
                                    if isinstance(child, dict) and 'name' in child:
                                        cleaned_child = {
                                            'name': child.get('name', 'Unknown Child Event'),
                                            'duration': max(5, min(200, child.get('duration', 25))),
                                            'startTime': max(0, child.get('startTime', 0)),
                                            'children': clean_children(child.get('children', [])),
                                            'spanDetails': child.get('spanDetails', {})
                                        }
                                        cleaned_children.append(cleaned_child)
                                return cleaned_children
                            
                            cleaned_events = []
                            for event in events:
                                if isinstance(event, dict) and 'name' in event:
                                    cleaned_event = {
                                        'name': event.get('name', 'Unknown Event'),
                                        'duration': max(10, min(500, event.get('duration', 50))),
                                        'startTime': max(0, event.get('startTime', 0)),
                                        'children': clean_children(event.get('children', [])),
                                        'spanDetails': event.get('spanDetails', {})
                                    }
                                    cleaned_events.append(cleaned_event)
                            
                            if cleaned_events:  # Only proceed if we have valid events
                                self.send_response(200)
                                self.send_header('Content-type', 'application/json')
                                self.send_header('Access-Control-Allow-Origin', '*')
                                self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                                self.end_headers()
                                response_payload = json.dumps({'events': cleaned_events})
                                self.wfile.write(response_payload.encode())
                                print(f"[SERVER] Successfully generated {len(cleaned_events)} comprehensive trace events with span details")
                                return
                        
                        # If we get here, parsing failed or no valid events were found
                        raise ValueError("Failed to generate valid events from LLM response")
                    except (json.JSONDecodeError, ValueError, KeyError) as e:
                        print(f"[SERVER] Error parsing LLM response for trace events: {str(e)}")
                        print(f"[SERVER] Raw LLM response: {content}")
                        # Return enhanced fallback events that match interaction details
                        self.send_response(200)
                        self.send_header('Content-type', 'application/json')
                        self.send_header('Access-Control-Allow-Origin', '*')
                        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                        self.end_headers()
                        # Generate smarter fallback events with comprehensive span details
                        fallback_events = [
                            {
                                "name": "processCustomerIntent",
                                "duration": 45,
                                "startTime": 15,
                                "spanDetails": {
                                    "instructions": "Analyze customer message to understand intent and extract key information for Lennar Homes customer service assistance.",
                                    "input": "Customer message: [from user interaction]",
                                    "output": "Intent classification and extracted entities",
                                    "attributes": {
                                        "Status": "Success",
                                        "Agent ID": "Agentforce_Lennar_Customer_Service_001",
                                        "Model": "gpt-4o",
                                        "Confidence": "0.95",
                                        "Processing Type": "Natural Language Understanding"
                                    }
                                },
                                "children": [
                                    {
                                        "name": "classifyTopic",
                                        "duration": 20,
                                        "startTime": 25,
                                        "children": [],
                                        "spanDetails": {
                                            "instructions": None,
                                            "input": "Parsed customer intent and entities",
                                            "output": "Topic classification result",
                                            "attributes": {
                                                "Status": "Success",
                                                "Topic": "general_inquiries",
                                                "Confidence": "0.92"
                                            }
                                        }
                                    },
                                    {
                                        "name": "extractKeyEntities",
                                        "duration": 18,
                                        "startTime": 35,
                                        "children": [],
                                        "spanDetails": {
                                            "instructions": None,
                                            "input": "Customer message tokens",
                                            "output": "Extracted entities and variables",
                                            "attributes": {
                                                "Status": "Success",
                                                "Entities Found": "2",
                                                "Processing Method": "Named Entity Recognition"
                                            }
                                        }
                                    }
                                ]
                            },
                            {
                                "name": "executeBusinessLogic",
                                "duration": 65,
                                "startTime": 70,
                                "spanDetails": {
                                    "instructions": "Execute Lennar Homes customer service business logic based on classified topic and extracted information.",
                                    "input": "Topic, entities, and customer context",
                                    "output": "Business logic results and data retrieved",
                                    "attributes": {
                                        "Status": "Success",
                                        "Agent ID": "Agentforce_Lennar_Customer_Service_001",
                                        "Data Sources": "Construction Management System, Customer Preferences DB"
                                    }
                                },
                                "children": [
                                    {
                                        "name": "validateCustomerContext",
                                        "duration": 25,
                                        "startTime": 80,
                                        "children": [],
                                        "spanDetails": {
                                            "instructions": None,
                                            "input": "Customer identification and context",
                                            "output": "Validated customer information and preferences",
                                            "attributes": {
                                                "Status": "Success",
                                                "Customer Verified": "True",
                                                "Data Source": "Lennar Customer Database"
                                            }
                                        }
                                    },
                                    {
                                        "name": "retrieveLennarData",
                                        "duration": 30,
                                        "startTime": 110,
                                        "children": [],
                                        "spanDetails": {
                                            "instructions": None,
                                            "input": "Query parameters for Lennar Homes data",
                                            "output": "Retrieved home construction information and availability",
                                            "attributes": {
                                                "Status": "Success",
                                                "Records Retrieved": "12",
                                                "Data Sources": "Construction Progress DB, Design Center System"
                                            }
                                        }
                                    }
                                ]
                            },
                            {
                                "name": "generatePersonalizedResponse",
                                "duration": 35,
                                "startTime": 140,
                                "spanDetails": {
                                    "instructions": "Generate personalized, helpful response for Lennar Homes customer based on their inquiry and retrieved data.",
                                    "input": "Business logic results, customer preferences, available data",
                                    "output": "Personalized customer service response",
                                    "attributes": {
                                        "Status": "Success",
                                        "Agent ID": "Agentforce_Lennar_Customer_Service_001",
                                        "Model": "gpt-4o",
                                        "LLM Input Tokens": "485",
                                        "LLM Output Tokens": "127",
                                        "Temperature": "0.7",
                                        "Response Quality": "High"
                                    }
                                },
                                "children": [
                                    {
                                        "name": "formatResponseData",
                                        "duration": 15,
                                        "startTime": 150,
                                        "children": [],
                                        "spanDetails": {
                                            "instructions": None,
                                            "input": "Raw response content and formatting requirements",
                                            "output": "Formatted, user-friendly response",
                                            "attributes": {
                                                "Status": "Success",
                                                "Format": "Natural Language Text",
                                                "Length": "127 tokens"
                                            }
                                        }
                                    }
                                ]
                            }
                        ]
                        
                        response_payload = json.dumps({'events': fallback_events})
                        self.wfile.write(response_payload.encode())
                        print(f"[SERVER] Using enhanced fallback events for trace generation")
                
                # Dynamic trace events generation complete
                        
            except Exception as e:
                print(f"[SERVER] Error generating trace events: {str(e)}")
                print(f"[SERVER] Exception type: {type(e)}")
                try:
                    # Even on error, provide fallback trace events
                    self.send_response(200)  # Changed from 500 to 200 for graceful degradation
                    self.send_header('Content-type', 'application/json')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                    self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                    self.end_headers()
                    
                    # Provide minimal but functional events with span details on complete failure
                    emergency_events = [
                        {
                            "name": "processUserRequest",
                            "duration": 50,
                            "startTime": 20,
                            "children": [],
                            "spanDetails": {
                                "instructions": "Process incoming user request and prepare for response generation.",
                                "input": "User message from chat interface",
                                "output": "Processed request ready for response generation",
                                "attributes": {
                                    "Status": "Success",
                                    "Agent ID": "Agentforce_Lennar_Customer_Service_001",
                                    "Processing Mode": "Emergency Fallback"
                                }
                            }
                        },
                        {
                            "name": "generateResponse",
                            "duration": 40,
                            "startTime": 80,
                            "children": [],
                                                            "spanDetails": {
                                    "instructions": "Generate helpful response for Lennar Homes customer service interaction.",
                                    "input": "Processed user request",
                                    "output": "Generated customer service response",
                                    "attributes": {
                                        "Status": "Success",
                                        "Agent ID": "Agentforce_Lennar_Customer_Service_001",
                                        "Model": "Emergency Fallback",
                                        "Response Type": "Standard Customer Service Assistance"
                                    }
                                }
                        }
                    ]
                    
                    response_payload = json.dumps({'events': emergency_events})
                    self.wfile.write(response_payload.encode())
                    print(f"[SERVER] Provided emergency fallback events due to error")
                except Exception as nested_e:
                    print(f"[SERVER] Critical error in trace events fallback: {str(nested_e)}")
                    # At this point, just send a basic error response
                    try:
                        self.send_response(500)
                        self.send_header('Content-type', 'application/json')
                        self.send_header('Access-Control-Allow-Origin', '*')
                        self.end_headers()
                        error_response = json.dumps({'error': 'Unable to generate trace events', 'events': []})
                        self.wfile.write(error_response.encode())
                    except:
                        pass  # Give up gracefully if even basic response fails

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
                API_KEY = Config.OPENAI_API_KEY
                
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
                
                # Get current date for timeline context
                from datetime import datetime, timedelta
                current_date = datetime.now()
                current_date_str = current_date.strftime("%B %d, %Y")
                
                full_prompt = f"""{simulator_prompt}

CURRENT DATE CONTEXT: Today is {current_date_str}. When providing any construction timelines, project dates, or completion dates, you MUST use dates that are today ({current_date_str}) or in the future. Never provide dates earlier than today.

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
- **TIMELINE RULE**: When providing construction progress, completion dates, or project timelines, ALWAYS use dates that are today ({current_date_str}) or in the future. For example:
  * If asked about completion date: "Your home is scheduled for completion in March 2025" (not "was completed in January 2024")
  * If asked about current progress: "Foundation work was completed last week, and framing is scheduled to begin next Monday"
  * If asked about site visits: "I can schedule a site visit for next Tuesday, January 14th"

EXAMPLE CORRECT RESPONSE:
{{
  "interaction_details": {{
    "topic": "Home Construction",
    "actions": ["Get Construction Progress", "Schedule Site Visit"],
    "variables": ["CustomerRecordId", "HomeModel", "CommunityLocation"],
    "retrieval": "Construction management database",
    "output": "Structured response with construction timeline"
  }}
}}

EXAMPLE INCORRECT (DO NOT DO THIS):
{{
  "interaction_details": {{
    "topic": "Search Construction Status",  // WRONG - not in valid list
    "actions": ["Search Construction", "Compile Progress Report"],  // WRONG - not in valid list
    "variables": ["CustomerRecordId", "HomeModel"],
    "retrieval": "Construction database",
    "output": "Structured response with progress"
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
                            "content": "You are a Lennar Customer Service AI assistant. You must respond with valid JSON containing 'response', 'interaction_details', 'summary', 'descriptions', and 'subtitles' fields. The interaction_details should include topic, actions (array), variables (array), retrieval, and output. CRITICAL: You MUST ONLY use topics and actions that are explicitly provided in the valid lists. DO NOT create, invent, modify, or use any other topics or actions. If you see a list of valid topics and actions, you must copy them exactly. Generate specific, detailed descriptions and concise subtitles for each step. IMPORTANT: When providing construction timelines or project dates, ALWAYS use dates that are today or in the future. Never provide dates earlier than today's date."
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
                
                try:
                    with urllib.request.urlopen(req, timeout=25) as response:
                        openai_response = response.read().decode('utf-8')
                        response_data = json.loads(openai_response)
                        print(f"[SERVER] OpenAI API response received for simulator")
                except (urllib.error.URLError, urllib.error.HTTPError, json.JSONDecodeError) as e:
                    print(f"[SERVER] Simulator API request failed: {e}")
                    self.send_response(200)
                    self.send_header('Content-type', 'application/json')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
                    self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                    self.end_headers()
                    response = json.dumps({
                        'content': "I'm having trouble connecting to the AI service. Please try again in a moment.",
                        'interaction_details': {
                            'topic': 'Error',
                            'actions': [],
                            'variables': [],
                            'retrieval': 'Error',
                            'output': 'Error Response'
                        }
                    })
                    self.wfile.write(response.encode())
                    return
                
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
    
    def extract_modified_blocks(self, response_text):
        """Extract modified Editor.js blocks from LLM response"""
        try:
            # Look for the MODIFIED_BLOCKS: section in multiple formats
            patterns = [
                # Pattern 1: Raw JSON after MODIFIED_BLOCKS:
                r'MODIFIED_BLOCKS:\s*(\{[\s\S]*?\})\s*(?:\n|$)',
                # Pattern 2: JSON wrapped in code blocks
                r'MODIFIED_BLOCKS:\s*```(?:json)?\s*(\{[\s\S]*?\})\s*```',
                # Pattern 3: Just JSON in code blocks anywhere in response
                r'```(?:json)?\s*(\{\s*"blocks"[\s\S]*?\})\s*```',
                # Pattern 4: More flexible - any JSON with blocks array
                r'(\{\s*"blocks"\s*:\s*\[[\s\S]*?\]\s*\})',
                # Pattern 5: MODIFIED_BLOCKS followed by any JSON structure
                r'MODIFIED_BLOCKS:\s*(\{[\s\S]*)',
                # Pattern 6: Look for any large JSON block that might contain blocks
                r'(\{[^{]*"blocks"[^{]*\[[^{]*\{[^{]*"type"[\s\S]*?\]\s*\})'
            ]
            
            json_str = None
            matched_pattern = None
            for i, pattern in enumerate(patterns):
                match = re.search(pattern, response_text, re.MULTILINE | re.DOTALL)
                if match:
                    json_str = match.group(1).strip()
                    matched_pattern = f"Pattern {i+1}"
                    print(f"[SERVER] Found JSON with {matched_pattern}: {pattern[:50]}...")
                    break
            
            if not json_str:
                print(f"[SERVER] No JSON blocks found with any pattern")
                print(f"[SERVER] Response text (first 1000 chars): {response_text[:1000]}...")
                
                # Try to find ANY JSON-like structure
                import re
                json_like = re.search(r'(\{[\s\S]*\})', response_text)
                if json_like:
                    print(f"[SERVER] Found JSON-like structure, attempting to parse...")
                    json_str = json_like.group(1)
                else:
                    return None
                
            print(f"[SERVER] Extracted JSON ({matched_pattern or 'fallback'}): {json_str[:300]}...")
            
            # Try to clean up the JSON string
            json_str = json_str.strip()
            if json_str.endswith('```'):
                json_str = json_str[:-3].strip()
                
            # Parse the JSON
            modified_blocks = json.loads(json_str)
            
            # Validate that it has the expected structure
            if 'blocks' in modified_blocks and isinstance(modified_blocks['blocks'], list):
                print(f"[SERVER] Successfully parsed {len(modified_blocks['blocks'])} blocks")
                return modified_blocks
            else:
                print(f"[SERVER] Invalid blocks structure in response")
                print(f"[SERVER] Available keys: {list(modified_blocks.keys()) if isinstance(modified_blocks, dict) else 'not a dict'}")
                return None
                
        except json.JSONDecodeError as e:
            print(f"[SERVER] JSON decode error: {str(e)}")
            print(f"[SERVER] JSON string that failed: {json_str[:300]}...")
            
            # Try to fix common JSON issues
            try:
                # Remove trailing commas
                cleaned_json = re.sub(r',(\s*[}\]])', r'\1', json_str)
                modified_blocks = json.loads(cleaned_json)
                if 'blocks' in modified_blocks and isinstance(modified_blocks['blocks'], list):
                    print(f"[SERVER] Successfully parsed after cleanup: {len(modified_blocks['blocks'])} blocks")
                    return modified_blocks
            except:
                pass
                
            return None
        except Exception as e:
            print(f"[SERVER] Error extracting modified blocks: {str(e)}")
            return None
    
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
            "Home Construction",
            "Design Center", 
            "Warranty Service",
            "Financing Options",
            "Community Information",
            "Home Features",
            "Billing Questions",
            "General Inquiries",
            "Emergency Assistance",
            "Off Topic"
        ]
    
    def get_valid_actions(self):
        """Get valid actions from af-script.yaml"""
        return [
            "Set Topic",
            "Get Construction Progress",
            "Schedule Site Visit",
            "Update Home Preferences",
            "Get Design Options",
            "Schedule Design Appointment",
            "Get Upgrade Pricing",
            "Submit Warranty Request",
            "Schedule Warranty Service",
            "Get Warranty Information",
            "Get Financing Options",
            "Calculate Payment",
            "Get Pre Approval",
            "Get Community Information",
            "Get School Information",
            "Get Neighborhood Amenities",
            "Get Home Features",
            "Get Floor Plans",
            "Get Energy Efficiency",
            "Get Home Billing",
            "Process Payment",
            "Dispute Charge",
            "Emergency Contact",
            "Construction Emergency"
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
            subtitles['retrieval'] = f"Lennar Customer Service Guide"
        else:
            subtitles['retrieval'] = "No document accessed"
        
        # Output subtitle
        output = interaction_details.get('output', 'Text Response')
        subtitles['output'] = f"Response format optimized"
        
        return subtitles

if __name__ == "__main__":
    # Use Heroku's PORT environment variable or fallback to 3003 for local development
    PORT = int(os.environ.get('PORT', 3003))
    Handler = FileSaveHandler
    
    with socketserver.TCPServer(("", PORT), Handler) as httpd:
        print(f"Server running at http://localhost:{PORT}")
        print("Press Ctrl+C to stop the server")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down server...")
            httpd.shutdown()

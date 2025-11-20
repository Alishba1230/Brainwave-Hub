let token = localStorage.getItem('brainstormToken'); // Retrieve token on load
let currentSessionId = null;
const socket = io('http://localhost:8000', {
    path: '/socket.io',
    autoConnect: false,
    transports: ['websocket', 'polling'],
    auth: { token: token } // Set auth initially
});

// Global functions
function loadIdeas() {
    if (currentSessionId && token) {
        console.log('Loading ideas for session:', currentSessionId, 'with token:', token.substring(0, 10) + '...');
        fetch(`http://localhost:8000/api/v1/sessions/${currentSessionId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        }).then(response => {
            console.log('Ideas Response:', response.status, response.statusText);
            if (!response.ok) throw new Error('Failed to fetch ideas');
            return response.json();
        }).then(data => {
            console.log('Loaded ideas data:', data.ideas);
            const ideasContainer = document.getElementById('ideasContainer');
            if (ideasContainer) {
                const originalIdeas = data.ideas.filter(idea => !idea.refined_from);
                ideasContainer.innerHTML = originalIdeas.map(idea => {
                    const ideaId = idea.idea_id || 'no-id';
                    const userEmail = getEmailFromToken(token);
                    const hasVoted = idea.votes?.includes(userEmail) || false;
                    console.log(`Generating HTML for idea: ${idea.idea}, idea_id: ${ideaId}, hasVoted: ${hasVoted}`);
                    return `
                        <div class="b rounded-2xl shadow p-4 hover:-translate-y-1 hover:shadow-lg transition relative hover-effect" style="background-color: #fdf2fa;">
                        <span class="absolute mb-1 top-3 right-4 text-xs text-pink-500 ">
                        ${idea.created_by ? idea.created_by.split('@')[0] : 'example'}
                        </span>
                            <h3 class="font-bold mt-3">${idea.idea}</h3>
                            <p class="text-sm text-gray-500 mt-2">${idea.idea_description}</p>
                            <div class="mt-6 flex justify-between text-sm text-gray-600">
                                <div class="flex gap-4">
                                    <button onclick="upvoteIdea('${ideaId}')" class="${hasVoted ? 'text-[#fd9d2e]' : ''}">
                                        <i class="fa-solid fa-thumbs-up"></i> ${idea.votes?.length || 0}
                                    </button>
                                    <button onclick="showModal('comment', '${ideaId}')">
                                        <i class="fa-solid fa-comment"></i> ${idea.comments?.length || 0}
                                    </button>
                                </div>
                                <button onclick="showModal('refine', '${ideaId}')" class="text-gray-600 hover:text-purple-600">
                                    <i class="fa-solid fa-code-branch"></i> Refine
                                </button>
                            </div>
                        </div>
                    `;
                }).join('');
                const ideaCount = document.getElementById('ideaCount');
                if (ideaCount) ideaCount.textContent = originalIdeas.length;
                const ideaCountMain = document.getElementById('ideaCountMain');
                if (ideaCountMain) ideaCountMain.textContent = ` ${originalIdeas.length} Ideas`;
            } else {
                console.error('ideasContainer element not found');
            }
        }).catch(error => console.error('Error loading ideas:', error));
    } else {
        console.error('No session ID or token available for loadIdeas:', { currentSessionId, token });
    }
}

function loadComments(ideaId) {
    if (currentSessionId && token) {
        fetch(`http://localhost:8000/api/v1/sessions/${currentSessionId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        }).then(response => {
            console.log('Comments Response:', response.status, response.statusText);
            return response.json();
        }).then(data => {
            console.log('Loaded comments for idea:', ideaId, data.ideas);
            const idea = data.ideas.find(i => i.idea_id === ideaId || i.idea_id === ideaId.replace('no-id', ''));
            const commentList = document.getElementById('commentList');
            if (commentList) {
                commentList.innerHTML = idea ? idea.comments.map(c => `
                    <div class="flex items-center mb-2">
                        <div class="w-8 h-8 bg-gray-300 rounded-full mr-2"></div>
                        <div>
                            <p class="font-semibold">${c.created_by}</p>
                            <p class="text-xs">${new Date(c.created_at).toLocaleString()}</p>
                            <p>${c.content}</p>
                        </div>
                    </div>
                `).join('') : '<p>No comments yet</p>';
            } else {
                console.error('commentList element not found');
            }
        }).catch(error => console.error('Error loading comments:', error));
    } else {
        console.error('No session ID or token available for loadComments');
    }
}

function loadRefinements(ideaId) {
    if (currentSessionId && token) {
        fetch(`http://localhost:8000/api/v1/sessions/${currentSessionId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        }).then(response => {
            console.log('Refinements Response:', response.status, response.statusText);
            return response.json();
        }).then(data => {
            console.log('Loaded refinements for idea:', ideaId, data.ideas);
            const idea = data.ideas.find(i => i.idea_id === ideaId || i.idea_id === ideaId.replace('no-id', ''));
            const refineList = document.getElementById('refineList');
            if (refineList) {
                const refinements = data.ideas.filter(i => i.refined_from === ideaId);
                refineList.innerHTML = refinements.length ? refinements.map(r => `
                    <div class="flex items-center mb-2">
                        <div class="w-8 h-8 bg-gray-300 rounded-full mr-2"></div>
                        <div>
                            <p class="font-semibold">${r.created_by}</p>
                            <p class="text-xs">${new Date(r.created_at).toLocaleString()}</p>
                            <p>${r.idea_description}</p>
                        </div>
                    </div>
                `).join('') : '<p>No refinements yet</p>';
            } else {
                console.error('refineList element not found');
            }
        }).catch(error => console.error('Error loading refinements:', error));
    } else {
        console.error('No session ID or token available for loadRefinements');
    }
}

function debugIdeaId(ideaId, functionName) {
    console.log(`${functionName} received ideaId:`, ideaId, typeof ideaId);
    if (ideaId === 'undefined' || ideaId === undefined || ideaId === 'no-id') {
        console.error('Invalid ideaId detected in', functionName);
        const clickedElement = event ? event.target : document.activeElement;
        const ideaElement = clickedElement.closest('[data-idea-id]');
        if (ideaElement) {
            const correctIdeaId = ideaElement.getAttribute('data-idea-id');
            console.log('Found correct ideaId from DOM:', correctIdeaId);
            return correctIdeaId;
        }
    }
    return ideaId;
}

function loadAIInsights() {
    const aiInsightsDiv = document.getElementById('aiInsightsDiv');
    if (aiInsightsDiv && currentSessionId === '68d2ea6f1681ba49be48f75f') {
        aiInsightsDiv.innerHTML = `
        <div class="mt-4 max-w-5xl mx-auto">
            <div class="insight-card rounded-xl p-4 shadow-md">
                <!-- Header -->
                <div class="flex items-center space-x-3 mb-4">
                    <div class="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
                        <i class="fas fa-sparkles text-white text-xs"></i>
                    </div>
                    <div>
                        <h2 class="text-lg font-bold text-gray-800">AI Insights</h2>
                        <p class="text-gray-600 text-xs">Smart connections</p>
                    </div>
                </div>
                
                <!-- Main Insight Card -->
                <div class="bg-white rounded-lg p-3 shadow-sm border border-gray-100">
                    <!-- Insight Header -->
                    <div class="flex items-start justify-between mb-2">
                        <div class="flex items-center space-x-2">
                            <div class="w-6 h-6 bg-orange-100 rounded flex items-center justify-center">
                                <i class="fas fa-link text-orange-500 text-xs"></i>
                            </div>
                            <h3 class="text-sm font-semibold text-gray-800">Integrated Urban Solar Network for Inclusive Clean Energy Access</h3>
                        </div>
                        <span class="match-badge px-2 py-0.5 rounded-full text-xs font-medium">
                            92% match
                        </span>
                    </div>
                    
                    <!-- Insight Description -->
                    <p class="text-gray-700 text-xs leading-snug mb-3">
                        Install solar panels on government rooftops to generate clean energy, and create community solar farms to provide access to households without rooftop space, forming an integrated urban solar energy network.
                    </p>
                    
                    <!-- Linked Ideas -->
                    <div class="space-y-1">
                        <p class="text-xs font-medium text-gray-600">Linked ideas:</p>
                        <div class="flex flex-wrap gap-2">
                            <span class="linked-idea-pill px-2 py-1 rounded-full text-xs font-medium cursor-pointer">
                                Solar Panels on Govt Rooftops
                            </span>
                            <span class="linked-idea-pill px-2 py-1 rounded-full text-xs font-medium cursor-pointer">
                                Community Solar Farms
                            </span>
                        </div>
                    </div>
                </div>
                <div class="mt-4 bg-white rounded-lg p-3 shadow-sm border border-gray-100">
                    <!-- Insight Header -->
                    <div class="flex items-start justify-between mb-2">
                        <div class="flex items-center space-x-2">
                            <div class="w-6 h-6 bg-orange-100 rounded flex items-center justify-center">
                                <i class="fas fa-link text-orange-500 text-xs"></i>
                            </div>
                            <h3 class="text-sm font-semibold text-gray-800">Urban Farming</h3>
                        </div>
                        <span class="match-badge px-2 py-0.5 rounded-full text-xs font-medium">
                            88% match
                        </span>
                    </div>
                    
                    <!-- Insight Description -->
                    <p class="text-gray-700 text-xs leading-snug mb-3">
                        Develop urban farming models powered by renewable waste-to-energy sources.
                    </p>
                    
                    <!-- Linked Ideas -->
                    <div class="space-y-1">
                        <p class="text-xs font-medium text-gray-600">Linked ideas:</p>
                        <div class="flex flex-wrap gap-2">
                            <span class="linked-idea-pill px-2 py-1 rounded-full text-xs font-medium cursor-pointer">
                                Promote Vertical Farming
                            </span>
                            <span class="linked-idea-pill px-2 py-1 rounded-full text-xs font-medium cursor-pointer">
                                Modular Vertical Farms
                            </span>
                        </div>
                    </div>
                </div>
                <div class="mt-4 bg-white rounded-lg p-3 shadow-sm border border-gray-100">
                    <!-- Insight Header -->
                    <div class="flex items-start justify-between mb-2">
                        <div class="flex items-center space-x-2">
                            <div class="w-6 h-6 bg-orange-100 rounded flex items-center justify-center">
                                <i class="fas fa-link text-orange-500 text-xs"></i>
                            </div>
                            <h3 class="text-sm font-semibold text-gray-800">EV Ecosystem</h3>
                        </div>
                        <span class="match-badge px-2 py-0.5 rounded-full text-xs font-medium">
                            85% match
                        </span>
                    </div>
                    
                    <!-- Insight Description -->
                    <p class="text-gray-700 text-xs leading-snug mb-3">
                        Design an integrated solar-powered EV ecosystem for public transport.
                    </p>
                    
                    <!-- Linked Ideas -->
                    <div class="space-y-1">
                        <p class="text-xs font-medium text-gray-600">Linked ideas:</p>
                        <div class="flex flex-wrap gap-2">
                            <span class="linked-idea-pill px-2 py-1 rounded-full text-xs font-medium cursor-pointer">
                                Electric Buses & Shared EVs
                            </span>
                            <span class="linked-idea-pill px-2 py-1 rounded-full text-xs font-medium cursor-pointer">
                                Solar-Powered EV Charging Stations
                            </span>
                        </div>
                    </div>
                </div>
            </div>
            </div>
        `;
    } 
    else if (aiInsightsDiv && currentSessionId === '68d2fdb31681ba49be48f80c') {
        aiInsightsDiv.innerHTML = ` <div class="mt-4 max-w-5xl mx-auto">

  <div class="insight-card rounded-xl p-4 shadow-md">
        <!-- Header -->
        <div class="flex items-center space-x-3 mb-4">
            <div class="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
                <i class="fas fa-sparkles text-white text-xs"></i>
            </div>
            <div>
                <h2 class="text-lg font-bold text-pink-500">AI Insights</h2>
                <p class="text-gray-600 text-xs">Smart connections</p>
            </div>
        </div>
        
        <!-- Main Insight Card -->
        <div class="bg-white rounded-lg p-3 shadow-sm border border-gray-100">
            <!-- Insight Header -->
            <div class="flex items-start justify-between mb-2">
                <div class="flex items-center space-x-2">
                    <div class="w-6 h-6 bg-orange-100 rounded flex items-center justify-center">
                        <i class="fas fa-link text-orange-500 text-xs"></i>
                    </div>
                    <h3 class="text-sm font-semibold text-gray-800">Semantic Authority Engine</h3>
                </div>
                <span class="match-badge px-2 py-0.5 rounded-full text-xs font-medium">
                    83% match
                </span>
            </div>
            
            <!-- Insight Description -->
            <p class="text-gray-700 text-xs leading-snug mb-3">
Build an AI-assisted system that generates long-form cornerstone content while auto-linking it into dynamic pillar-cluster networks to boost search authority.            
            <!-- Linked Ideas -->
            <div class="space-y-1">
                <p class="text-xs font-medium text-gray-600">Linked ideas:</p>
                <div class="flex flex-wrap gap-2">
                    <span class="linked-idea-pill px-2 py-1 rounded-full text-xs font-medium cursor-pointer">
High-Intent Blog Content                    </span>
                    <span class="linked-idea-pill px-2 py-1 rounded-full text-xs font-medium cursor-pointer">
Pillar-Cluster Strategy                    </span>
                </div>
            </div>
        </div>
        <div class="mt-4 bg-white rounded-lg p-3 shadow-sm border border-gray-100">
            <!-- Insight Header -->
            <div class="flex items-start justify-between mb-2">
                <div class="flex items-center space-x-2">
                    <div class="w-6 h-6 bg-orange-100 rounded flex items-center justify-center">
                        <i class="fas fa-link text-orange-500 text-xs"></i>
                    </div>
                    <h3 class="text-sm font-semibold text-gray-800">Multimedia Speed-Optimized SEO Hub</h3>
                </div>
                <span class="match-badge px-2 py-0.5 rounded-full text-xs font-medium">
                    88% match
                </span>
            </div>
            
            <!-- Insight Description -->
            <p class="text-gray-700 text-xs leading-snug mb-3">
Develop lightweight video delivery with auto-transcriptions optimized for Core Web Vitals, ensuring SEO gain without slowing site performance.            <!-- Linked Ideas -->
            <div class="space-y-1">
                <p class="text-xs font-medium text-gray-600">Linked ideas:</p>
                <div class="flex flex-wrap gap-2">
                    <span class="linked-idea-pill px-2 py-1 rounded-full text-xs font-medium cursor-pointer">
Site Speed & Core Web Vitals                    </span>
                    <span class="linked-idea-pill px-2 py-1 rounded-full text-xs font-medium cursor-pointer">
Video Content + SEO Transcripts                    </span>
                </div>
            </div>
        </div>

                <div class="mt-4 bg-white rounded-lg p-3 shadow-sm border border-gray-100">
            <!-- Insight Header -->
            <div class="flex items-start justify-between mb-2">
                <div class="flex items-center space-x-2">
                    <div class="w-6 h-6 bg-orange-100 rounded flex items-center justify-center">
                        <i class="fas fa-link text-orange-500 text-xs"></i>
                    </div>
                    <h3 class="text-sm font-semibold text-gray-800">Seasonal Intent Navigator</h3>
                </div>
                <span class="match-badge px-2 py-0.5 rounded-full text-xs font-medium">
                    85% match
                </span>
            </div>
            
            <!-- Insight Description -->
            <p class="text-gray-700 text-xs leading-snug mb-3">
Design a content calendar that maps seasonal keyword spikes to long-form articles, ensuring maximum organic reach when user intent is highest.            <div class="space-y-1">
                <p class="text-xs font-medium text-gray-600">Linked ideas:</p>
                <div class="flex flex-wrap gap-2">
                    <span class="linked-idea-pill px-2 py-1 rounded-full text-xs font-medium cursor-pointer">
High-Intent Blog Content                    <span class="linked-idea-pill px-2 py-1 rounded-full text-xs font-medium cursor-pointer">
Refresh Old Content & Backlinks                   </span>
                </div>
            </div>
        </div>
    </div>
</div>`; // Clear the div if condition is not met
    }
    else if (aiInsightsDiv) {
        aiInsightsDiv.innerHTML = ''; // Clear the div if condition is not met
    }
}

socket.on('connect', () => {
    console.log('WebSocket Connected:', socket.id, 'with auth:', socket.auth);
    updateConnectionStatus('WebSocket Connected');
    if (currentSessionId) {
        socket.emit('join', { session_id: currentSessionId, user_email: getEmailFromToken(token) }, (response) => {
            if (response && response.error) {
                console.error('Join failed:', response.error);
                alert('Failed to join session: ' + response.error);
            } else {
                console.log(`Auto-joined session ${currentSessionId} on connect`);
            }
        });
    }
});

socket.on('connect_error', (err) => {
    console.error('connect_error:', err.message, err.data, 'Auth sent:', socket.auth);
    updateConnectionStatus('WebSocket Connection Failed: ' + err.message);
    setTimeout(() => socket.connect(), 1000); // Retry connection after 1 second
});

socket.on('disconnect', (reason) => {
    console.warn('disconnect:', reason, 'Auth was:', socket.auth);
    updateConnectionStatus('WebSocket Disconnected: ' + reason);
    setTimeout(() => socket.connect(), 1000); // Retry connection after 1 second
});

socket.on('connected', (data) => {
    console.log('Connection confirmed (server):', data.message);
});

socket.on('new_idea', (data) => {
    console.log('Received new_idea:', data);
    if (data.id === currentSessionId) {
        loadIdeas(); // Reload ideas on new idea event
    }
});

socket.on('vote', (data) => {
    console.log('Received vote:', data);
    if (data.id === currentSessionId) {
        loadIdeas();
    }
});

socket.on('comment', (data) => {
    console.log('Received comment:', data);
    if (data.id === currentSessionId) {
        loadIdeas();
    }
});

socket.on('refine_idea', (data) => {
    console.log('Received refine_idea:', data);
    if (data.id === currentSessionId) {
        loadIdeas();
    }
});

socket.on('join_response', (data) => {
    console.log('Join response:', data);
    if (data.session_id === currentSessionId) {
        loadSessionData();
    }
});

function updateConnectionStatus(message) {
    const statusElement = document.getElementById('connectionStatus');
    if (statusElement && !statusElement.classList.contains('hidden')) {
        statusElement.textContent = message;
    }
}

function showSection(sectionId, sessionId = null) {
    const url = {
        'home': 'home.html',
        'dashboard': 'dashboard.html',
        'sessionPage': 'session.html' + (sessionId ? `?sessionId=${sessionId}` : ''),
        'mySessionsPage': 'my-sessions.html',
        'publicSessionsPage': 'public-sessions.html'
    }[sectionId];
    window.location.href = url;
}

function waitForSocketConnection(cb) {
    const maxAttempts = 10;
    let attempts = 0;
    const interval = setInterval(() => {
        if (socket.connected) {
            clearInterval(interval);
            cb();
        } else if (attempts >= maxAttempts) {
            console.error('Failed to connect to WebSocket after max attempts');
            clearInterval(interval);
        } else {
            attempts++;
            console.log(`Waiting for WebSocket connection, attempt ${attempts}/${maxAttempts}`);
        }
    }, 500);
}

function showModal(type, ideaId) {
    const modal = document.getElementById(`${type}Modal`);
    if (modal) {
        modal.style.display = 'block';
        if (type === 'comment') {
            loadComments(ideaId);
            document.getElementById('submitComment').onclick = () => {
                const content = document.getElementById('commentInput').value;
                if (content && currentSessionId && ideaId) {
                    socket.emit('comment', { session_id: currentSessionId, idea_id: ideaId, content });
                    document.getElementById('commentInput').value = '';
                    modal.style.display = 'none';
                } else {
                    alert('Comment content and session ID are required!');
                }
            };
        } else if (type === 'refine') {
            loadRefinements(ideaId);
            document.getElementById('submitRefine').onclick = () => {
                const idea = document.getElementById('refinedIdea').value;
                const description = document.getElementById('refinedDescription').value;
                if (idea && description && currentSessionId && ideaId) {
                    socket.emit('refine_idea', { session_id: currentSessionId, idea, idea_description: description, refined_from: ideaId });
                    document.getElementById('refinedIdea').value = '';
                    document.getElementById('refinedDescription').value = '';
                    modal.style.display = 'none';
                } else {
                    alert('Idea, description, and session ID are required!');
                }
            };
        }
        modal.onclick = (e) => {
            if (e.target === modal) modal.style.display = 'none';
        };
    }
}

function getEmailFromToken(t) {
    if (!t) return '';
    try {
        const payload = JSON.parse(atob(t.split('.')[1]));
        return payload.email || payload.sub || '';
    } catch (e) {
        console.error('Token decode error', e);
        return '';
    }
}

window.joinSession = (sessionId) => {
    if (!token) {
        console.error('No token available to join session');
        alert('Please log in to join a session!');
        return;
    }
    currentSessionId = sessionId;
    localStorage.setItem('currentSessionId', sessionId); // Persist session ID
    socket.auth.token = token; // Ensure auth is updated
    console.log('Attempting to join session:', sessionId, 'with token:', token.substring(0, 10) + '...', 'Auth:', socket.auth);
    if (!socket.connected) {
        console.log('Socket not connected, connecting now...');
        socket.connect();
        waitForSocketConnection(() => {
            socket.emit('join', { session_id: sessionId, user_email: getEmailFromToken(token) }, (response) => {
                if (response && response.error) {
                    console.error('Join failed:', response.error);
                    alert('Failed to join session: ' + response.error);
                } else {
                    console.log(`Emitted join for session: ${sessionId}`);
                }
            });
        });
    } else {
        socket.emit('join', { session_id: sessionId, user_email: getEmailFromToken(token) }, (response) => {
            if (response && response.error) {
                console.error('Join failed:', response.error);
                alert('Failed to join session: ' + response.error);
            } else {
                console.log(`Emitted join for session: ${sessionId}`);
            }
        });
    }
    showSection('sessionPage', sessionId); // Pass sessionId in URL
};

function loadSessionData() {
    if (!currentSessionId || !token) {
        console.error('No session ID or token available for loadSessionData');
        return;
    }
    fetch(`http://localhost:8000/api/v1/sessions/${currentSessionId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
    }).then(response => {
        if (!response.ok) throw new Error('Failed to fetch session data');
        return response.json();
    }).then(data => {
        const userEmail = getEmailFromToken(token);
        const sessionUserName = document.getElementById('sessionUserName');
        if (sessionUserName) sessionUserName.textContent = `Hello ${data.user?.full_name || userEmail.split('@')[0]}! 👋`;
        const sessionUserEmail = document.getElementById('sessionUserEmail');
        if (sessionUserEmail) sessionUserEmail.textContent = userEmail;
        const sessionTitle = document.getElementById('sessionTitle');
        if (sessionTitle) sessionTitle.textContent = data.title || 'Untitled Session';
        const sessionTitleMain = document.getElementById('sessionTitleMain');
        if (sessionTitleMain) sessionTitleMain.textContent = data.title || 'Untitled Session';
        const sessionDescription = document.getElementById('sessionDescription');
        if (sessionDescription) sessionDescription.textContent = data.description || 'No description';
        const sessionCreator = document.getElementById('sessionCreator');
        if (sessionCreator) sessionCreator.textContent = `Led by ${data.created_by || 'Unknown'} · ${data.user?.role || 'User'}`;
        const participantCount = document.getElementById('participantCount');
        if (participantCount) participantCount.textContent = `${data.participants?.length || 0} Participants`;
        const ideaCount = document.getElementById('ideaCount');
        if (ideaCount) ideaCount.textContent = data.ideas?.filter(i => !i.refined_from).length || 0;
        const ideaCountMain = document.getElementById('ideaCountMain');
        if (ideaCountMain) ideaCountMain.textContent = ` ${data.ideas?.filter(i => !i.refined_from).length || 0} Ideas`;
        const participantsList = document.getElementById('participantsList');
        if (participantsList) {
            const otherParticipants = data.participants?.filter(p => p !== userEmail) || [];
            participantsList.innerHTML = otherParticipants.map(p => `<li class="text-sm text-gray-600">${p}</li>`).join('');
        }
        loadIdeas();
        updateEngagementChart(data); // Update chart with session data
    }).catch(error => console.error('Error loading session data:', error));
}

function upvoteIdea(ideaId) {
    ideaId = debugIdeaId(ideaId, 'upvoteIdea');
    if (ideaId === 'undefined' || !ideaId || ideaId === 'no-id') {
        console.error('Invalid ideaId:', ideaId);
        return;
    }
    if (!socket.connected) {
        console.error('Socket not connected - cannot emit vote');
        waitForSocketConnection(() => {
            if (currentSessionId && ideaId) {
                const userEmail = getEmailFromToken(token);
                socket.emit('vote', { session_id: currentSessionId, idea_id: ideaId, vote_type: 'up', user: userEmail });
                loadIdeas(); // Refresh to update vote count and style
            } else {
                alert('Session ID and idea ID are required!');
            }
        });
    } else if (currentSessionId && ideaId) {
        const userEmail = getEmailFromToken(token);
        socket.emit('vote', { session_id: currentSessionId, idea_id: ideaId, vote_type: 'up', user: userEmail });
        loadIdeas(); // Refresh to update vote count and style
    } else {
        alert('Session ID and idea ID are required!');
    }
}

function loadSessions() {
    if (!token) {
        console.error('No token available for loadSessions');
        return;
    }
    console.log('Loading sessions with token:', token.substring(0, 10) + '...');
    fetch('http://localhost:8000/api/v1/sessions/', {
        headers: { 'Authorization': `Bearer ${token}` }
    }).then(response => {
        console.log('Sessions Response:', response.status, response.statusText);
        if (!response.ok) throw new Error('Failed to fetch sessions');
        return response.json();
    }).then(data => {
        console.log('Sessions Data:', data);
        const myEmail = getEmailFromToken(token);
        console.log('My email from token:', myEmail);
        const mySessions = document.getElementById('mySessions');
        if (mySessions) {
            mySessions.innerHTML = data.filter(s => s.participants.includes(myEmail)).map(s => `
                 <div class="bg-gray-50 rounded-lg p-6 shadow hover:-translate-y-2 transition">
          <div class="flex items-center mb-3 text-pink-500 text-xl">
            <i class="fas fa-lightbulb"></i>
          </div>
                  <h3 class="font-bold text-lg mb-2">${s.title}</h3> 
                            <p class="text-gray-600 text-sm mb-4">${s.description}</p>
          <div class="flex items-center justify-between text-sm text-gray-700 mb-4">
            <span><i class="fas fa-users mr-1"></i> ${s.participants?.length || 0} participants</span>
            <span><i class="fas fa-lightbulb mr-1"></i> ${s.ideas?.length || 0} ideas</span>
          </div>

          <button onclick="joinSession('${s.id}')" class="ml-2 bg-pink-400 hover:bg-pink-500 text-white py-1 px-2 rounded-lg font-semibold">Join</button>
        </div>
                
                `).join('');
        } else {
            console.error('mySessions element not found');
        }
        const publicSessions = document.getElementById('publicSessionsDetailed');
        if (publicSessions) {
            publicSessions.innerHTML = data.filter(s => s.is_public).map(s => `
                
        <div class="bg-gray-50 rounded-lg p-6 shadow hover:-translate-y-2 transition">
          <div class="flex items-center mb-3 text-pink-500 text-xl">
            <i class="fas fa-lightbulb"></i>
          </div>
                  <h3 class="font-bold text-lg mb-2">${s.title}</h3> 
                            <p class="text-gray-600 text-sm mb-4">${s.description}</p>
          <div class="flex items-center justify-between text-sm text-gray-700 mb-4">
            <span><i class="fas fa-users mr-1"></i> ${s.participants?.length || 0} participants</span>
            <span><i class="fas fa-lightbulb mr-1"></i> ${s.ideas?.length || 0} ideas</span>
          </div>

          <button onclick="joinSession('${s.id}')" class="w-full bg-pink-400 hover:bg-pink-500 text-white py-2 rounded-lg font-semibold">Join</button>
        </div>
                
            `).join('');
        } else {
            console.error('publicSessionsDetailed element not found');
        }
    }).catch(error => console.error('Error loading sessions:', error));
}

function loadDashboard() {
    if (!token) {
        console.error('No token available for loadDashboard');
        return;
    }
    const email = getEmailFromToken(token);
    fetch('http://localhost:8000/api/v1/sessions/', {
        headers: { 'Authorization': `Bearer ${token}` }
    }).then(response => {
        if (!response.ok) throw new Error('Failed to fetch sessions');
        return response.json();
    }).then(data => {
        const userName = data.user?.full_name || email.split('@')[0]; // Fallback to email username
        document.getElementById('userName').textContent = userName;
        document.getElementById('userEmail').textContent = email;
        const mySessions = data.filter(s => s.participants.includes(email));
        const totalSessions = mySessions.length;
        const ideasContributed = mySessions.reduce((sum, s) => sum + (s.ideas?.length || 0), 0);
        const votesReceived = mySessions.reduce((sum, s) => sum + s.ideas?.reduce((acc, i) => acc + (i.votes?.length || 0), 0) || 0, 0); // Updated to votes
        const activeSessions = mySessions.filter(s => !s.ended_at).length;
        const thisWeekIdeas = mySessions.reduce((sum, s) => {
            const weekStart = new Date();
            weekStart.setDate(weekStart.getDate() - weekStart.getDay());
            return sum + (s.ideas?.filter(i => new Date(i.created_at) >= weekStart).length || 0);
        }, 0);

        document.getElementById('totalSessions').textContent = totalSessions;
        document.getElementById('ideasContributed').textContent = ideasContributed;
        document.getElementById('notesReceived').textContent = votesReceived; // Updated to reflect "Votes Received"
        document.getElementById('activeSessions').textContent = activeSessions;
        document.getElementById('ideasThisWeek').textContent = thisWeekIdeas + ' Ideas';

        const recentSessions = mySessions.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)).slice(0, 4); // Sort by creation date if available
        const recentSessionsDiv = document.getElementById('recentSessions');
        if (recentSessionsDiv) {
            recentSessionsDiv.innerHTML = recentSessions.map(s => `
                <div class="bg-white/80 p-4 rounded-lg flex justify-between items-center transition-transform duration-300 hover:-translate-y-2">
                    <div>
                        <div class="flex items-start space-x-3">
                            <img src="./assets/sescon.png" height="50px" width="50px">
                            <div>
                                <p class="font-semibold">${s.title}</p>
                                <p class="text-sm text-gray-600">Creator: ${s.created_by || 'Unknown'}</p>
                            </div>
                        </div>
                    </div>
                    <div class="text-right">
                        <p class="text-sm">${s.participants?.length || 0} participants</p>
                        <button class="w-full bg-pink-400 hover:bg-pink-500 text-white py-2 rounded-lg font-semibold" onclick="joinSession('${s.id}')">Join</button>
                    </div>
                </div>
            `).join('');
        } else {
            console.error('recentSessions element not found');
        }
    }).catch(error => console.error('Error loading dashboard:', error));
}

function updateEngagementChart(sessionData) {
    const userEmail = getEmailFromToken(token);
    const userIdeas = sessionData.ideas?.filter(i => i.created_by === userEmail).length || 0;
    const userVotes = sessionData.ideas?.reduce((sum, i) => sum + (i.votes?.includes(userEmail) ? 1 : 0), 0) || 0;
    const userComments = sessionData.ideas?.reduce((sum, i) => sum + (i.comments?.filter(c => c.created_by === userEmail).length || 0), 0) || 0;
    const totalParticipants = sessionData.participants?.length || 1; // Avoid division by zero
    const avgIdeas = sessionData.ideas?.length / totalParticipants || 0;
    const avgVotes = sessionData.ideas?.reduce((sum, i) => sum + (i.votes?.length || 0), 0) / totalParticipants || 0;
    const avgComments = sessionData.ideas?.reduce((sum, i) => sum + (i.comments?.length || 0), 0) / totalParticipants || 0;

    window.updateEngagementChart([userIdeas, userVotes, userComments], [avgIdeas, avgVotes, avgComments]);
}

document.addEventListener('DOMContentLoaded', () => {
    // Declare variables once at the top
    const homeBtn = document.getElementById('homeBtn');
    const dashboardBtn = document.getElementById('dashboardBtn');
    const mySessionsBtn = document.getElementById('mySessionsBtn');
    const publicSessionsBtn = document.getElementById('publicSessionsBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const signInBtn = document.getElementById('signInBtn');
    const submitSignIn = document.getElementById('submitSignIn');
    const signUpBtn = document.getElementById('signUpBtn');
    const submitSignUp = document.getElementById('submitSignUp');
    const createPrivateSession = document.getElementById('createPrivateSession');
    const createPublicSession = document.getElementById('createPublicSession');
    const submitIdea = document.getElementById('submitIdea');
    const sessionSearch = document.getElementById('sessionSearch');

    // Navigation
    if (homeBtn) {
        console.log('Attaching event to homeBtn');
        homeBtn.addEventListener('click', () => showSection('home'));
    }

    if (dashboardBtn) {
        console.log('Attaching event to dashboardBtn');
        dashboardBtn.addEventListener('click', () => showSection('dashboard'));
    }

    if (mySessionsBtn) {
        console.log('Attaching event to mySessionsBtn');
        mySessionsBtn.addEventListener('click', () => showSection('mySessionsPage'));
    } else {
        console.warn('mySessionsBtn not found on this page');
    }

    if (publicSessionsBtn) {
        console.log('Attaching event to publicSessionsBtn');
        publicSessionsBtn.addEventListener('click', () => showSection('publicSessionsPage'));
    } else {
        console.warn('publicSessionsBtn not found on this page');
    }

    if (logoutBtn) {
        console.log('Attaching event to logoutBtn');
        logoutBtn.addEventListener('click', () => {
            token = null;
            currentSessionId = null;
            localStorage.removeItem('brainstormToken'); // Clear token on logout
            socket.disconnect();
            showSection('home');
        });
    }

    // Sign In
    if (signInBtn) {
        console.log('Attaching event to signInBtn');
        signInBtn.addEventListener('click', () => {
            window.location.href = 'signin.html';
        });
    }

    if (submitSignIn) {
        console.log('Attaching event to submitSignIn');
        submitSignIn.addEventListener('click', (e) => {
            e.preventDefault();
            const email = document.getElementById('signInEmail')?.value;
            const password = document.getElementById('signInPassword')?.value;
            console.log('Sign In Attempt:', { email, password });
            fetch('http://localhost:8000/api/v1/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: email, password })
            }).then(response => {
                console.log('Sign In Response:', response);
                if (!response.ok) throw new Error('Sign-in failed');
                return response.json();
            }).then(data => {
                console.log('Sign In Data:', data);
                if (data.access_token) {
                    token = data.access_token;
                    localStorage.setItem('brainstormToken', token); // Save token to localStorage
                    console.log('Stored token in localStorage:', token.substring(0, 10) + '...');
                    socket.auth.token = token; // Update socket auth
                    showSection('dashboard');
                    loadDashboard();
                } else {
                    alert(data.detail || 'Sign in failed');
                }
            }).catch(error => console.error('Sign In Error:', error));
        });
    }

    // Sign Up
    if (signUpBtn) {
        console.log('Attaching event to signUpBtn');
        signUpBtn.addEventListener('click', () => {
            window.location.href = 'signup.html';
        });
    }

    if (submitSignUp) {
        console.log('Attaching event to submitSignUp');
        submitSignUp.addEventListener('click', async (e) => {
            e.preventDefault();
            const name = document.getElementById('signUpName')?.value;
            const email = document.getElementById('signUpEmail')?.value;
            const password = document.getElementById('signUpPassword')?.value;
            const phone = document.getElementById('signUpPhone')?.value;
            console.log('Sign Up Attempt:', { name, email, password, phone });
            const response = await fetch('http://localhost:8000/api/v1/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ full_name: name, email, password, phone_number: phone })
            });
            console.log('Sign Up Response:', response);
            const data = await response.json();
            console.log('Sign Up Data:', data);
            if (data.message) {
                const loginResponse = await fetch('http://localhost:8000/api/v1/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: email, password })
                });
                console.log('Login Response:', loginResponse);
                const loginData = await loginResponse.json();
                console.log('Login Data:', loginData);
                if (loginData.access_token) {
                    token = loginData.access_token;
                    localStorage.setItem('brainstormToken', token); // Save token to localStorage
                    console.log('Stored token in localStorage:', token.substring(0, 10) + '...');
                    socket.auth.token = token; // Update socket auth
                    showSection('dashboard');
                    loadDashboard();
                } else {
                    alert(loginData.detail || 'Login failed after sign-up');
                }
            } else {
                alert(data.detail || 'Sign up failed');
            }
        });
    }

    // Dashboard Actions
    // if (createPrivateSession) {
    //     console.log('Attaching event to createPrivateSession');
    //     createPrivateSession.addEventListener('click', () => {
    //         console.log('Creating Private Session - Token:', token ? 'Present' : 'Absent');
    //         const title = prompt('Enter session title:');
    //         const description = prompt('Enter session description:');
    //         if (token && title && description) {
    //             fetch('http://localhost:8000/api/v1/sessions/', {
    //                 method: 'POST',
    //                 headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    //                 body: JSON.stringify({ title, description, is_public: false })
    //             }).then(response => {
    //                 console.log('Create Private Session Response:', response);
    //                 if (!response.ok) throw new Error('Failed to create session');
    //                 return response.json();
    //             }).then(data => {
    //                 console.log('Create Private Session Data:', data);
    //                 loadDashboard();
    //             }).catch(error => console.error('Create Private Session Error:', error));
    //         } else {
    //             console.error('Missing required fields:', { token, title, description });
    //             alert('Token, title, and description are required!');
    //         }
    //     });
    // }
    if (createPrivateSession) {
    console.log('Attaching event to createPrivateSession');
    createPrivateSession.addEventListener('click', () => {
        console.log('Creating Private Session - Token:', token ? 'Present' : 'Absent');
        const modal = document.getElementById('createPrivateSessionModal');
        if (modal) {
            modal.style.display = 'flex';
            const submitPrivateSession = document.getElementById('submitPrivateSession');
            const cancelPrivateSession = document.getElementById('cancelPrivateSession');
            const sessionTitleInputModalPrivate = document.getElementById('sessionTitleInputModalPrivate');
            const sessionDescriptionInputModalPrivate = document.getElementById('sessionDescriptionInputModalPrivate');

            if (submitPrivateSession && cancelPrivateSession) {
                submitPrivateSession.onclick = () => {
                    const title = sessionTitleInputModalPrivate.value.trim();
                    const description = sessionDescriptionInputModalPrivate.value.trim();
                    if (token && title && description) {
                        fetch('http://localhost:8000/api/v1/sessions/', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                            body: JSON.stringify({ title, description, is_public: false })
                        }).then(response => {
                            console.log('Create Private Session Response:', response);
                            if (!response.ok) throw new Error('Failed to create session');
                            return response.json();
                        }).then(data => {
                            console.log('Create Private Session Data:', data);
                            modal.style.display = 'none';
                            sessionTitleInputModalPrivate.value = '';
                            sessionDescriptionInputModalPrivate.value = '';
                            loadDashboard();
                        }).catch(error => console.error('Create Private Session Error:', error));
                    } else {
                        console.error('Missing required fields:', { token, title, description });
                        alert('Token, title, and description are required!');
                    }
                };

                cancelPrivateSession.onclick = () => {
                    modal.style.display = 'none';
                    sessionTitleInputModalPrivate.value = '';
                    sessionDescriptionInputModalPrivate.value = '';
                };

                modal.onclick = (e) => {
                    if (e.target === modal) {
                        modal.style.display = 'none';
                        sessionTitleInputModalPrivate.value = '';
                        sessionDescriptionInputModalPrivate.value = '';
                    }
                };
            }
        }
    });
}

    // if (createPublicSession) {
    //     console.log('Attaching event to createPublicSession');
    //     createPublicSession.addEventListener('click', () => {
    //         console.log('Creating Public Session - Token:', token ? 'Present' : 'Absent');
    //         const title = prompt('Enter session title:');
    //         const description = prompt('Enter session description:');
    //         if (token && title && description) {
    //             fetch('http://localhost:8000/api/v1/sessions/', {
    //                 method: 'POST',
    //                 headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${    token}` },
    //                 body: JSON.stringify({ title, description, is_public: true })
    //             }).then(response => {
    //                 console.log('Create Public Session Response:', response);
    //                 if (!response.ok) throw new Error('Failed to create session');
    //                 return response.json();
    //             }).then(data => {
    //                 console.log('Create Public Session Data:', data);
    //                 loadDashboard();
    //             }).catch(error => console.error('Create Public Session Error:', error));
    //         } else {
    //             console.error('Missing required fields:', { token, title, description });
    //             alert('Token, title, and description are required!');
    //         }
    //     });
    // }
    if (createPublicSession) {
    console.log('Attaching event to createPublicSession');
    createPublicSession.addEventListener('click', () => {
        console.log('Creating Public Session - Token:', token ? 'Present' : 'Absent');
        const modal = document.getElementById('createPublicSessionModal');
        if (modal) {
            modal.style.display = 'flex';
            const submitPublicSession = document.getElementById('submitPublicSession');
            const cancelPublicSession = document.getElementById('cancelPublicSession');
            const sessionTitleInputModal = document.getElementById('sessionTitleInputModal');
            const sessionDescriptionInputModal = document.getElementById('sessionDescriptionInputModal');

            if (submitPublicSession && cancelPublicSession) {
                submitPublicSession.onclick = () => {
                    const title = sessionTitleInputModal.value.trim();
                    const description = sessionDescriptionInputModal.value.trim();
                    if (token && title && description) {
                        fetch('http://localhost:8000/api/v1/sessions/', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                            body: JSON.stringify({ title, description, is_public: true })
                        }).then(response => {
                            console.log('Create Public Session Response:', response);
                            if (!response.ok) throw new Error('Failed to create session');
                            return response.json();
                        }).then(data => {
                            console.log('Create Public Session Data:', data);
                            modal.style.display = 'none';
                            sessionTitleInputModal.value = '';
                            sessionDescriptionInputModal.value = '';
                            loadDashboard();
                        }).catch(error => console.error('Create Public Session Error:', error));
                    } else {
                        console.error('Missing required fields:', { token, title, description });
                        alert('Token, title, and description are required!');
                    }
                };

                cancelPublicSession.onclick = () => {
                    modal.style.display = 'none';
                    sessionTitleInputModal.value = '';
                    sessionDescriptionInputModal.value = '';
                };

                modal.onclick = (e) => {
                    if (e.target === modal) {
                        modal.style.display = 'none';
                        sessionTitleInputModal.value = '';
                        sessionDescriptionInputModal.value = '';
                    }
                };
            }
        }
    });
}

    // Session Page Actions
    if (submitIdea) {
        console.log('Attaching event to submitIdea');
        submitIdea.addEventListener('click', () => {
            const title = document.getElementById('ideaTitleInput')?.value;
            const description = document.getElementById('ideaDescriptionInput')?.value;
            if (!socket.connected) {
                console.error('Socket not connected - cannot emit new_idea');
                waitForSocketConnection(() => {
                    if (title && description && currentSessionId) {
                        console.log(`Emitting new_idea: session_id=${currentSessionId}, idea=${title}, description=${description}`);
                        socket.emit('new_idea', { session_id: currentSessionId, idea: title, idea_description: description });
                        document.getElementById('ideaTitleInput').value = '';
                        document.getElementById('ideaDescriptionInput').value = '';
                    } else {
                        alert('Title, description, and session ID are required!');
                    }
                });
            } else if (title && description && currentSessionId) {
                console.log(`Emitting new_idea: session_id=${currentSessionId}, idea=${title}, description=${description}`);
                socket.emit('new_idea', { session_id: currentSessionId, idea: title, idea_description: description });
                document.getElementById('ideaTitleInput').value = '';
                document.getElementById('ideaDescriptionInput').value = '';
            } else {
                alert('Title, description, and session ID are required!');
            }
        });
    }

    // End Session
    const endSessionBtn = document.getElementById('endSessionBtn');
    if (endSessionBtn) {
        endSessionBtn.addEventListener('click', () => {
            if (currentSessionId && token) {
                if (confirm('Are you sure you want to end this session?')) {
                    fetch(`http://localhost:8000/api/v1/sessions/${currentSessionId}`, {
                        method: 'DELETE',
                        headers: { 'Authorization': `Bearer ${token}` }
                    }).then(response => {
                        if (!response.ok) throw new Error('Failed to end session');
                        alert('Session ended successfully!');
                        currentSessionId = null;
                        localStorage.removeItem('currentSessionId');
                        showSection('dashboard');
                    }).catch(error => console.error('Error ending session:', error));
                }
            } else {
                alert('No active session to end!');
            }
        });
    }

    // Generate Report
    // const generateReportBtn = document.getElementById('generateReportBtn');
    // if (generateReportBtn) {
    //     generateReportBtn.addEventListener('click', () => {
    //         alert('Report generation feature is under development!');
    //         // TODO: Implement report generation API call
    //     });
    // }
    const generateReportBtn = document.getElementById('generateReportBtn');
if (generateReportBtn) {
    generateReportBtn.addEventListener('click', () => {
        if (currentSessionId === "68d2ea6f1681ba49be48f75f") {
            window.location.href = 'report.html';
        } 
        else if(currentSessionId=== "68d2fdb31681ba49be48f80c"){
                        window.location.href = 'report2.html';

        }
        else {
            alert('Report generation feature is under development!');
            // TODO: Implement report generation API call
        }
    });
}
    

    // Mind Map View
    const mindmapViewBtn = document.getElementById('mindmapViewBtn');
    if (mindmapViewBtn) {
        mindmapViewBtn.addEventListener('click', () => {
            if (currentSessionId === "68d2ea6f1681ba49be48f75f" || currentSessionId === "68d2fdb31681ba49be48f80c"  ) {
            window.location.href = 'mindmap.html';
        } else {
            alert('Mind map view feature is under development!');}
            // TODO: Implement mind map visualization
        });
    }

    // Search Filter for Public Sessions
    if (sessionSearch) {
        sessionSearch.addEventListener('input', () => {
            const searchTerm = sessionSearch.value.toLowerCase();
            fetch('http://localhost:8000/api/v1/sessions/public', {
                headers: { 'Authorization': `Bearer ${token}` }
            }).then(response => {
                if (!response.ok) throw new Error('Failed to fetch sessions');
                return response.json();
            }).then(data => {
                const filteredSessions = data.filter(s => s.title.toLowerCase().includes(searchTerm));
                const publicSessions = document.getElementById('publicSessionsDetailed');
                if (publicSessions) {
                    publicSessions.innerHTML = filteredSessions.map(s => `
                        <div class="bg-gray-50 rounded-lg p-6 shadow hover:-translate-y-2 transition">
          <div class="flex items-center mb-3 text-pink-500 text-xl">
            <i class="fas fa-lightbulb"></i>
          </div>
                  <h3 class="font-bold text-lg mb-2">${s.title}</h3> 
                            <p class="text-gray-600 text-sm mb-4">${s.description}</p>
          <div class="flex items-center justify-between text-sm text-gray-700 mb-4">
            <span><i class="fas fa-users mr-1"></i> ${s.participants?.length || 0} participants</span>
            <span><i class="fas fa-lightbulb mr-1"></i> ${s.ideas?.length || 0} ideas</span>
          </div>
          
          <button onclick="joinSession('${s.id}')" class="w-full bg-pink-400 hover:bg-pink-500 text-white py-2 rounded-lg font-semibold">Join</button>
        </div>
                    `).join('');
                }
            }).catch(error => console.error('Error filtering sessions:', error));
        });
    }

    // Initial State
    const currentPage = window.location.pathname.split('/').pop();
    if (currentPage === 'dashboard.html' && token) {
        loadDashboard(); // Load dashboard data on page load if token exists
    } else if (currentPage === 'session.html') {
        const urlParams = new URLSearchParams(window.location.search);
        currentSessionId = urlParams.get('sessionId') || localStorage.getItem('currentSessionId');
        if (currentSessionId) {
            loadSessionData();
            socket.connect();
            waitForSocketConnection(() => {
                console.log('Socket ready for session:', currentSessionId);
                socket.emit('join', { session_id: currentSessionId, user_email: getEmailFromToken(token) }, (response) => {
                    if (response && response.error) {
                        console.error('Initial join failed:', response.error);
                        alert('Failed to join session: ' + response.error);
                    } else {
                        console.log(`Initial join emitted for session: ${currentSessionId}`);
                    }
                });
            });
            loadAIInsights();
        } else {
            console.error('No currentSessionId available on session.html');
        }
    } else if (currentPage === 'my-sessions.html' && token) {
        fetch('http://localhost:8000/api/v1/sessions/my', {
            headers: { 'Authorization': `Bearer ${token}` }
        }).then(response => {
            console.log('My Sessions Response:', response.status, response.statusText);
            return response.json();
        }).then(data => {
            const mySessions = document.getElementById('mySessionsDetailed');
            if (mySessions) {
                mySessions.innerHTML = data.map(s => `
                    <div class="bg-gray-50 rounded-lg p-6 shadow hover:-translate-y-2 transition">
          <div class="flex items-center mb-3 text-pink-500 text-xl">
            <i class="fas fa-lightbulb"></i>
          </div>
                  <h3 class="font-bold text-lg mb-2">${s.title}</h3> 
                            <p class="text-gray-600 text-sm mb-4">${s.description}</p>
          <div class="flex items-center justify-between text-sm text-gray-700 mb-4">
            <span><i class="fas fa-users mr-1"></i> ${s.participants?.length || 0} participants</span>
            <span><i class="fas fa-lightbulb mr-1"></i> ${s.ideas?.length || 0} ideas</span>
          </div>

          <button onclick="joinSession('${s.id}')" class="w-full bg-pink-400 hover:bg-pink-500 text-white py-2 rounded-lg font-semibold">Join</button>
        </div>
                    
                    `).join('');
            } else {
                console.error('mySessionsDetailed element not found');
            }
        }).catch(error => console.error('Error loading my sessions:', error));
    } else if (currentPage === 'public-sessions.html' && token) {
        fetch('http://localhost:8000/api/v1/sessions/public', {
            headers: { 'Authorization': `Bearer ${token}` }
        }).then(response => {
            console.log('Public Sessions Response:', response.status, response.statusText);
            return response.json();
        }).then(data => {
            const publicSessions = document.getElementById('publicSessionsDetailed');
            if (publicSessions) {
                publicSessions.innerHTML = data.map(s => `
                    <div class="bg-gray-50 rounded-lg p-6 shadow hover:-translate-y-2 transition">
          <div class="flex items-center mb-3 text-pink-500 text-xl">
            <i class="fas fa-lightbulb"></i>
          </div>
                  <h3 class="font-bold text-lg mb-2">${s.title}</h3> 
                            <p class="text-gray-600 text-sm mb-4">${s.description}</p>
          <div class="flex items-center justify-between text-sm text-gray-700 mb-4">
            <span><i class="fas fa-users mr-1"></i> ${s.participants?.length || 0} participants</span>
            <span><i class="fas fa-lightbulb mr-1"></i> ${s.ideas?.length || 0} ideas</span>
          </div>
          
          <button onclick="joinSession('${s.id}')" class="w-full bg-pink-400 hover:bg-pink-500 text-white py-2 rounded-lg font-semibold">Join</button>
        </div>
                `).join('');
            } else {
                console.error('publicSessionsDetailed element not found');
            }
        }).catch(error => console.error('Error loading public sessions:', error));
    } else if (currentPage === 'signup.html') {
        // Form is already visible by default
    } else if (currentPage === 'signin.html') {
        // Form is already visible by default
    }
});

    const BASE_URL = "https://api.mail.gw";
    let token = null, currentEmail = null, currentPassword = null;

    function randomString(len = 10) {
      const chars = "abcdefghijklmnopqrstuvwxyz1234567890";
      return Array.from({length: len}, () => chars.charAt(Math.floor(Math.random() * chars.length))).join('');
    }

    /**
     * Generates a new temporary email address.
     */
    async function genEmail() {
      const addrInput = document.getElementById("addr");
      const loadingAnimation = document.getElementById("loadingAnimation");
      
      addrInput.style.display = 'none';
      loadingAnimation.style.display = 'flex';
      addrInput.value = "Generating Address..."; // Show loading text in case animation is missed
      document.getElementById('messageView').style.display = 'none';

      try {
        // 1. Get a domain
        const domainRes = await fetch(`${BASE_URL}/domains`);
        const domains = await domainRes.json();
        const domain = domains["hydra:member"][0].domain;

        // 2. Generate credentials
        currentEmail = `${randomString()}@${domain}`;
        currentPassword = randomString(12);
        
        // 3. Create the account
        await fetch(`${BASE_URL}/accounts`, {
          method: "POST", headers: {"Content-Type":"application/json"},
          body: JSON.stringify({ address: currentEmail, password: currentPassword }),
        });
        
        // 4. Get the auth token
        const tokenRes = await fetch(`${BASE_URL}/token`, {
          method: "POST", headers: {"Content-Type":"application/json"},
          body: JSON.stringify({ address: currentEmail, password: currentPassword }),
        });
        token = (await tokenRes.json()).token;

        // 5. Update UI
        addrInput.value = currentEmail;
        refreshMail();
      } catch (error) {
        console.error("Error generating email:", error);
        addrInput.value = "Error generating email. Try again.";
      } finally {
        loadingAnimation.style.display = 'none';
        addrInput.style.display = 'block';
      }
    }

    async function refreshMail() {
      if (!token) return;
      document.getElementById('messageView').style.display = 'none';
      
      try {
        const messagesRes = await fetch(`${BASE_URL}/messages`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const messages = (await messagesRes.json())["hydra:member"];
        
        const tbody = document.querySelector("#emails tbody");
        tbody.innerHTML = "";
        
        if (messages.length === 0) {
          document.getElementById("emptyBox").style.display = "block";
          document.getElementById("emails").style.display = "none";
          return;
        }
        
        document.getElementById("emptyBox").style.display = "none";
        document.getElementById("emails").style.display = "table";
        messages.forEach((msg) => {
          const row = document.createElement("tr");
          // Use data attribute to store message ID for safe retrieval
          row.setAttribute('data-message-id', msg.id); 
          row.onclick = () => readMessage(msg.id);
          row.innerHTML = `
            <td>${msg.from.address}</td>
            <td>${msg.subject || "(No subject)"}</td>
            <td>${new Date(msg.createdAt).toLocaleString()}</td>
          `;
          tbody.appendChild(row);
        });
      } catch (error) {
        console.error("Error refreshing mail:", error);
        // Optionally display an error message to the user
      }
    }

    function showCopyToast() {
      const toast = document.getElementById("copyToast");
      // Reset animation
      toast.classList.remove('animate');
      void toast.offsetWidth; // Trigger reflow
      toast.style.display = "block";
      // The original CSS handles the fade in/out animation using keyframes
      setTimeout(() => toast.style.display = "none", 2800);
    }
    
    async function readMessage(id) {
      try {
        const res = await fetch(`${BASE_URL}/messages/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const msg = await res.json();
        
        document.getElementById('messageFrom').textContent = msg.from.address;
        document.getElementById('messageSubject').textContent = msg.subject || '(No Subject)';
        document.getElementById('messageDate').textContent = new Date(msg.createdAt).toLocaleString();
        
        // Prefer plain text content for display
        const content = msg.text || msg.html || "(No content available)";

        // Handle array of HTML parts if present
        document.getElementById('messageBody').textContent = Array.isArray(content) ? content.join('\n') : content;
        
        const messageView = document.getElementById('messageView');
        messageView.style.display = 'block';
        messageView.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (error) {
         console.error("Error reading message:", error);
      }
    }

    /**
     * Copies the email address to the clipboard with a fallback mechanism.
     */
    function copyAddr() {
      const addrInput = document.getElementById("addr");
      if (!addrInput.value || addrInput.value.includes("Generating Address") || addrInput.value.includes("Error")) return;

      // 1. Try modern Clipboard API (preferred)
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(addrInput.value).then(() => {
            showCopyToast();
        }).catch(() => {
            // Fallback if modern API fails (e.g., permission issue)
            fallbackCopy(addrInput);
        });
      } else {
        // 2. Use document.execCommand fallback (older browsers/non-secure context)
        fallbackCopy(addrInput);
      }
    }

    /**
     * Fallback copy mechanism using document.execCommand.
     */
    function fallbackCopy(inputElement) {
        let successful = false;
        try {
            inputElement.select();
            inputElement.setSelectionRange(0, 99999); /* For mobile devices */
            successful = document.execCommand('copy');
        } catch (err) {
            console.error('Fallback copy failed', err);
        }
        
        if (successful) {
            showCopyToast();
        } else {
            alert("Copy failed. Please manually copy the address: " + inputElement.value);
        }
    }
    
    // 3. Automatically generate email on page load
    window.onload = genEmail;
  
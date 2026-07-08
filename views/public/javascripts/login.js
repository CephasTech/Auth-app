
      const registerTab = document.getElementById('registerTab');
      const loginTab = document.getElementById('loginTab');
      const registerForm = document.getElementById('registerForm');
      const loginForm = document.getElementById('loginForm');
      const messageBox = document.getElementById('message');
      const tabIndicator = document.getElementById('tabIndicator');

      const showMessage = (text, isError = false) => {
        messageBox.textContent = text;
        messageBox.className = 'message';
        messageBox.classList.add(isError ? 'error' : 'success');
        messageBox.classList.remove('hidden');
      };

      const setActiveTab = tab => {
        const isRegister = tab === 'register';
        registerForm.classList.toggle('hidden', !isRegister);
        loginForm.classList.toggle('hidden', isRegister);
        registerTab.classList.toggle('active', isRegister);
        loginTab.classList.toggle('active', !isRegister);

        tabIndicator.style.transform = isRegister
          ? 'translateX(0)'
          : 'translateX(100%)';
        messageBox.classList.add('hidden');
      };

      registerTab.addEventListener('click', () => setActiveTab('register'));
      loginTab.addEventListener('click', () => setActiveTab('login'));

      const apiBase = window.location.origin;

      document
        .getElementById('registerButton')
        .addEventListener('click', async () => {
          const name = document.getElementById('registerName').value;
          const email = document.getElementById('registerEmail').value;
          const password = document.getElementById('registerPassword').value;

          try {
            const response = await fetch(apiBase + '/register', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name, email, password }),
            });
            const data = await response.json();
            if (!response.ok)
              throw new Error(data.error || 'Registration failed');
            document.getElementById('registerName').value = '';
            document.getElementById('registerEmail').value = '';
            document.getElementById('registerPassword').value = '';
            showMessage(
              'Registered successfully! You can register another user now.',
            );
            setActiveTab('register');
            document.getElementById('registerName').focus();
          } catch (err) {
            showMessage(err.message, true);
          }
        });

      document
        .getElementById('loginButton')
        .addEventListener('click', async () => {
          const email = document.getElementById('loginEmail').value;
          const password = document.getElementById('loginPassword').value;

          try {
            const response = await fetch(apiBase + '/login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email, password }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Login failed');
            showMessage('Login successful! Token stored in local storage.');
            localStorage.setItem('authToken', data.token);
          } catch (err) {
            showMessage(err.message, true);
          }
        });

      window.addEventListener('load', () => {
        tabIndicator.style.width = 'calc(50% - 12px)';
      });
    
package com.melba.security;

import com.melba.dao.UserDao;
import com.melba.model.Role;
import java.util.Locale;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.ApplicationArguments;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Creates the first administrator from deployment secrets when no admin exists yet. */
@Component
@Order(4)
public class BootstrapAdminRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(BootstrapAdminRunner.class);
    private static final Pattern USERNAME = Pattern.compile("^[a-z0-9_.-]{3,50}$");

    private final UserDao userDao;
    private final PasswordEncoder encoder;
    private final String name;
    private final String username;
    private final String password;

    public BootstrapAdminRunner(
            UserDao userDao,
            PasswordEncoder encoder,
            @Value("${BOOTSTRAP_ADMIN_NAME:}") String name,
            @Value("${BOOTSTRAP_ADMIN_USER:}") String username,
            @Value("${BOOTSTRAP_ADMIN_PASSWORD:}") String password) {
        this.userDao = userDao;
        this.encoder = encoder;
        this.name = name == null ? "" : name.strip();
        this.username = username == null ? "" : username.strip().toLowerCase(Locale.ROOT);
        this.password = password == null ? "" : password;
    }

    @Override
    public void run(ApplicationArguments args) {
        boolean configured = !name.isBlank() || !username.isBlank() || !password.isBlank();
        if (!configured) return;
        if (userDao.hasAdmin()) {
            log.info("Ya existe un administrador; se omite la creación inicial.");
            return;
        }
        if (name.isBlank() || !USERNAME.matcher(username).matches() || password.length() < 8 || password.length() > 200) {
            throw new IllegalStateException("Configura BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_USER y BOOTSTRAP_ADMIN_PASSWORD válidamente.");
        }
        userDao.create(name, username, encoder.encode(password), Role.ADMIN);
        log.info("Administrador inicial creado desde variables de entorno.");
    }
}

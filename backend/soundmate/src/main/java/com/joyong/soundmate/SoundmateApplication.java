package com.joyong.soundmate;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

@SpringBootApplication
@EnableJpaAuditing
public class SoundmateApplication {

	public static void main(String[] args) {
		SpringApplication.run(SoundmateApplication.class, args);
	}

}

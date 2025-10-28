package com.joyong.soundmate.domain.room.repository;


import com.joyong.soundmate.domain.room.entity.Room;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RoomRepository extends JpaRepository<Room, Long> { }
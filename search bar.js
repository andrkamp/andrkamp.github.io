import javax.swing.*;
import java.awt.*;
import java.awt.event.*;

public class SearchBar {
    public static void main(String[] args) {

        JFrame frame = new JFrame("Search Bar");
        frame.setSize(400, 150);
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        frame.setLayout(new FlowLayout());

        // Create search text field
        JTextField searchField = new JTextField(20);

        // Create search button
        JButton searchButton = new JButton("Search");

        // Search button action
        searchButton.addActionListener(e -> {
            String searchText = searchField.getText();

            JOptionPane.showMessageDialog(
                frame,
                "You searched for: " + searchText
            );
        });

        // Add components
        frame.add(new JLabel("Search:"));
        frame.add(searchField);
        frame.add(searchButton);

        frame.setVisible(true);
    }
}
